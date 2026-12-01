import express, { Request, Response } from "express";
import path from "path";
import { db, initDb } from "./db";
import { Order, Product, User } from "./types";

const PORT = 3000;

async function main(): Promise<void> {
  await initDb();

  const app = express();
  app.use(express.json());
  app.use(express.static(path.join(__dirname, "..", "public")));

  const orderSubscribers = new Map<number, Response[]>();
  let stockSubscribers: Response[] = [];

  function sendOrderEvent(order: Order): void {
    const subs = orderSubscribers.get(order.id);
    if (!subs) return;
    const payload = `event: order\ndata: ${JSON.stringify(order)}\n\n`;
    subs.forEach((res) => res.write(payload));
  }

  function sendStockEvent(product: Product): void {
    const payload = `event: stock\ndata: ${JSON.stringify(product)}\n\n`;
    stockSubscribers.forEach((res) => res.write(payload));
  }

  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({ status: "ok" });
  });

  app.get("/api/users", async (_req: Request, res: Response) => {
    const users = await db.getData("/users") as User[];
    res.json(users);
  });

  app.get("/api/products", async (_req: Request, res: Response) => {
    const products = await db.getData("/products") as Product[];
    res.json(products);
  });

  app.get("/api/orders/:id", async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const orders = await db.getData("/orders") as Order[];
    const order = orders.find((o) => o.id === id);

    if (!order) {
      res.status(404).json({ error: "Commande introuvable" });
      return;
    }

    res.json(order);
  });

  app.post("/api/orders", async (req: Request, res: Response) => {
    const { userId, productId, quantity } = req.body;

    if (
      typeof userId !== "number" ||
      typeof productId !== "number" ||
      typeof quantity !== "number" ||
      quantity <= 0
    ) {
      res.status(400).json({ error: "Champs invalides" });
      return;
    }

    const users = await db.getData("/users") as User[];
    const products = await db.getData("/products") as Product[];
    const orders = await db.getData("/orders") as Order[];

    const user = users.find((u) => u.id === userId);
    const product = products.find((p) => p.id === productId);

    if (!user) {
      res.status(404).json({ error: "Client introuvable" });
      return;
    }

    if (!product) {
      res.status(404).json({ error: "Produit introuvable" });
      return;
    }

    if (product.stock < quantity) {
      res.status(409).json({ error: "Stock insuffisant" });
      return;
    }

    product.stock -= quantity;
    await db.push("/products", products, true);
    sendStockEvent(product);

    const newOrder: Order = {
      id: orders.length + 1,
      userId,
      productId,
      quantity,
      status: "preparing",
      createdAt: new Date().toISOString(),
    };
    orders.push(newOrder);
    await db.push("/orders", orders, true);
    sendOrderEvent(newOrder);

    res.status(201).json(newOrder);
  });

  app.patch("/api/orders/:id/ship", async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const orders = await db.getData("/orders") as Order[];
    const order = orders.find((o) => o.id === id);

    if (!order) {
      res.status(404).json({ error: "Commande introuvable" });
      return;
    }

    if (order.status !== "preparing") {
      res.status(409).json({ error: "Transition impossible" });
      return;
    }

    order.status = "shipped";
    await db.push("/orders", orders, true);
    sendOrderEvent(order);

    setTimeout(async () => {
      const current = await db.getData("/orders") as Order[];
      const target = current.find((o) => o.id === id);

      if (target && target.status === "shipped") {
        target.status = "delivered";
        await db.push("/orders", current, true);
        sendOrderEvent(target);
      }
    }, 20000);

    res.json(order);
  });

  app.patch("/api/orders/:id/cancel", async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const orders = await db.getData("/orders") as Order[];
    const order = orders.find((o) => o.id === id);

    if (!order) {
      res.status(404).json({ error: "Commande introuvable" });
      return;
    }

    if (order.status !== "preparing") {
      res.status(409).json({ error: "Annulation impossible" });
      return;
    }

    const products = await db.getData("/products") as Product[];
    const product = products.find((p) => p.id === order.productId);

    if (product) {
      product.stock += order.quantity;
      await db.push("/products", products, true);
      sendStockEvent(product);
    }

    order.status = "cancelled";
    await db.push("/orders", orders, true);
    sendOrderEvent(order);

    res.json(order);
  });

  app.get("/api/orders/:id/events", (req: Request, res: Response) => {
    const id = Number(req.params.id);

    res.set({
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });
    res.flushHeaders();

    const subs = orderSubscribers.get(id) ?? [];
    subs.push(res);
    orderSubscribers.set(id, subs);

    req.on("close", () => {
      orderSubscribers.set(id, (orderSubscribers.get(id) ?? []).filter((r) => r !== res));
    });
  });

  app.get("/api/stock/events", (req: Request, res: Response) => {
    res.set({
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });
    res.flushHeaders();

    stockSubscribers.push(res);

    req.on("close", () => {
      stockSubscribers = stockSubscribers.filter((r) => r !== res);
    });
  });

  app.listen(PORT, () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

main().catch((err) => {
  console.error("Failed to start server", err);
  process.exit(1);
});
