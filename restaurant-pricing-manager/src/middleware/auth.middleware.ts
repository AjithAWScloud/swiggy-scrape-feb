import { Elysia } from "elysia";
import { jwt } from "@elysiajs/jwt";

export const authMiddleware = new Elysia({ name: "auth" })
  .use(
    jwt({
      name: "jwt",
      secret: process.env.JWT_SECRET!,
    })
  )
  .derive(async ({ jwt, headers }) => {
    const authHeader = headers.authorization;
    
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      throw new Error("Unauthorized");
    }

    const token = authHeader.substring(7);
    const payload = await jwt.verify(token);

    if (!payload) {
      throw new Error("Invalid token");
    }

    return {
      user: {
        userId: payload.userId as string,
        username: payload.username as string,
      },
    };
  })
  .as("plugin");
