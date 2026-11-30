import mongoose from "mongoose";
import { env } from "@/config/env.config";

export default async function connectDB() {
    try {
        await mongoose.connect(env.MONGO_URI, {
            autoIndex: env.NODE_ENV !== "production",
        });
        console.log("Connected to database");
    } catch (error) {
        console.error("Error connecting to database:", error);
        process.exit(1);
    }
}
