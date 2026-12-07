import "dotenv/config";
import { MongoClient, ObjectId } from "mongodb";

const client = new MongoClient(process.env.MONGODB_URI);
let db;

export async function getDb() {
  if (!db) {
    await client.connect();
    db = client.db(process.env.DB_NAME || "studiospace");
  }
  return db;
}

export const toId = (id) => (ObjectId.isValid(id) ? new ObjectId(id) : null);
export { ObjectId };
