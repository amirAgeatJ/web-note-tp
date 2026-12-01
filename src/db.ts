import { JsonDB, Config } from "node-json-db";
import { User, Product, Order } from "./types";

export const db = new JsonDB(new Config("data/db", true, true, "/"));

const SEED_USERS: User[] = [
  { id: 1, name: "Rayan Mat", username: "alice", email: "rayan@example.com" },
  { id: 2, name: "Lea Sam", username: "bruno", email: "lea@example.com" },
];

const SEED_PRODUCTS: Product[] = [
  { id: 1, name: "Console", stock: 11 },
  { id: 2, name: "Clavier", stock: 5 },
  { id: 3, name: "Ecran", stock: 10 },
];

async function ensurePath<T>(path: string, fallback: T): Promise<void> {
  try {
    await db.getData(path);
  } catch {
    await db.push(path, fallback, true);
  }
}

export async function initDb(): Promise<void> {
  await ensurePath<User[]>("/users", SEED_USERS);
  await ensurePath<Product[]>("/products", SEED_PRODUCTS);
  await ensurePath<Order[]>("/orders", []);
}
