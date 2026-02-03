import { db } from "../db";
import { users, otpVerifications } from "../db/schema";
import { eq } from "drizzle-orm";
import bcrypt from "bcrypt";
import { nanoid } from "nanoid";

const SALT_ROUNDS = 10;
const OTP_EXPIRY_MINUTES = 10;

export class AuthService {
  async registerUser(data: {
    username: string;
    restaurantName: string;
    email?: string;
    mobile?: string;
    password: string;
  }) {
    if (!data.email && !data.mobile) {
      throw new Error("Either email or mobile number is required");
    }

    const existingUser = await db.query.users.findFirst({
      where: data.email
        ? eq(users.email, data.email)
        : eq(users.mobile, data.mobile!),
    });

    if (existingUser) {
      throw new Error("User already exists with this email/mobile");
    }

    const passwordHash = await bcrypt.hash(data.password, SALT_ROUNDS);

    const [newUser] = await db
      .insert(users)
      .values({
        username: data.username,
        restaurantName: data.restaurantName,
        email: data.email || null,
        mobile: data.mobile || null,
        passwordHash,
        emailVerified: false,
      })
      .returning();

    return newUser;
  }

  async markEmailVerified(userId: string) {
    const [updatedUser] = await db
      .update(users)
      .set({ emailVerified: true, updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning();

    return updatedUser;
  }

  async getUserById(userId: string) {
    const user = await db.query.users.findFirst({
      where: eq(users.id, userId),
    });

    if (!user) {
      throw new Error("User not found");
    }

    return user;
  }

  async loginUser(identifier: string, password: string) {
    const user = await db.query.users.findFirst({
      where: (users, { or, eq }) =>
        or(eq(users.email, identifier), eq(users.mobile, identifier)),
    });

    if (!user) {
      throw new Error("Invalid credentials");
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);

    if (!isPasswordValid) {
      throw new Error("Invalid credentials");
    }

    return {
      id: user.id,
      username: user.username,
      restaurantName: user.restaurantName,
      email: user.email,
      mobile: user.mobile,
    };
  }

  async generateOTP(identifier: string, type: "email" | "mobile") {
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

    await db.insert(otpVerifications).values({
      identifier,
      otp,
      type,
      expiresAt,
    });

    return otp;
  }

  async verifyOTP(identifier: string, otp: string, type: "email" | "mobile") {
    const verification = await db.query.otpVerifications.findFirst({
      where: (otpVerifications, { and, eq }) =>
        and(
          eq(otpVerifications.identifier, identifier),
          eq(otpVerifications.otp, otp),
          eq(otpVerifications.type, type),
          eq(otpVerifications.verified, false)
        ),
    });

    if (!verification) {
      throw new Error("Invalid OTP");
    }

    if (new Date() > verification.expiresAt) {
      throw new Error("OTP has expired");
    }

    await db
      .update(otpVerifications)
      .set({ verified: true })
      .where(eq(otpVerifications.id, verification.id));

    return true;
  }

  async updateUsername(userId: string, newUsername: string) {
    const [updated] = await db
      .update(users)
      .set({ username: newUsername, updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning();

    return updated;
  }

  async updatePassword(userId: string, newPassword: string) {
    const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);

    const [updated] = await db
      .update(users)
      .set({ passwordHash, updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning();

    return updated;
  }
}

export const authService = new AuthService();
