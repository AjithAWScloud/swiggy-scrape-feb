import { Elysia, t } from "elysia";
import { authService } from "../services/auth.service";
import { emailService } from "../services/email.service";
import { jwt } from "@elysiajs/jwt";

export const authRoutes = new Elysia({ prefix: "/auth" })
  .use(
    jwt({
      name: "jwt",
      secret: process.env.JWT_SECRET!,
    })
  )
  .post(
    "/register",
    async ({ body, jwt }) => {
      try {
        const user = await authService.registerUser(body);

        if (user.email) {
          const otp = await authService.generateOTP(user.id, "email");
          await emailService.sendOTP(user.email, otp, user.username);

          return {
            success: true,
            message: "Registration successful. Please verify your email.",
            userId: user.id,
            email: user.email,
            requiresVerification: true,
          };
        }

        const token = await jwt.sign({
          userId: user.id,
          username: user.username,
        });

        return {
          success: true,
          user: {
            id: user.id,
            username: user.username,
            restaurantName: user.restaurantName,
            email: user.email,
            mobile: user.mobile,
          },
          token,
        };
      } catch (error) {
        return {
          success: false,
          error: (error as Error).message,
        };
      }
    },
    {
      body: t.Object({
        username: t.String(),
        restaurantName: t.String(),
        email: t.Optional(t.String()),
        mobile: t.Optional(t.String()),
        password: t.String(),
      }),
    }
  )
  .post(
    "/verify-email",
    async ({ body, jwt }) => {
      try {
        const verified = await authService.verifyOTP(body.userId, body.otp, "email");

        if (!verified) {
          return {
            success: false,
            error: "Invalid or expired OTP",
          };
        }

        const user = await authService.markEmailVerified(body.userId);

        if (user.email) {
          await emailService.sendWelcomeEmail(user.email, user.username, user.restaurantName);
        }

        const token = await jwt.sign({
          userId: user.id,
          username: user.username,
        });

        return {
          success: true,
          user: {
            id: user.id,
            username: user.username,
            restaurantName: user.restaurantName,
            email: user.email,
            mobile: user.mobile,
            emailVerified: user.emailVerified,
          },
          token,
        };
      } catch (error) {
        return {
          success: false,
          error: (error as Error).message,
        };
      }
    },
    {
      body: t.Object({
        userId: t.String(),
        otp: t.String(),
      }),
    }
  )
  .post(
    "/resend-otp",
    async ({ body }) => {
      try {
        const otp = await authService.generateOTP(body.userId, "email");
        
        const user = await authService.getUserById(body.userId);
        if (!user || !user.email) {
          throw new Error("User not found or email not provided");
        }

        await emailService.sendOTP(user.email, otp, user.username);

        return {
          success: true,
          message: "OTP resent successfully",
        };
      } catch (error) {
        return {
          success: false,
          error: (error as Error).message,
        };
      }
    },
    {
      body: t.Object({
        userId: t.String(),
      }),
    }
  )
  .post(
    "/login",
    async ({ body, jwt }) => {
      try {
        const user = await authService.loginUser(body.identifier, body.password);

        const token = await jwt.sign({
          userId: user.id,
          username: user.username,
        });

        return {
          success: true,
          user,
          token,
        };
      } catch (error) {
        return {
          success: false,
          error: (error as Error).message,
        };
      }
    },
    {
      body: t.Object({
        identifier: t.String(),
        password: t.String(),
      }),
    }
  )
  .post(
    "/generate-otp",
    async ({ body }) => {
      try {
        const otp = await authService.generateOTP(body.identifier, body.type);

        console.log(`OTP for ${body.identifier}: ${otp}`);

        return {
          success: true,
          message: "OTP sent successfully",
        };
      } catch (error) {
        return {
          success: false,
          error: (error as Error).message,
        };
      }
    },
    {
      body: t.Object({
        identifier: t.String(),
        type: t.Union([t.Literal("email"), t.Literal("mobile")]),
      }),
    }
  )
  .post(
    "/verify-otp",
    async ({ body }) => {
      try {
        await authService.verifyOTP(body.identifier, body.otp, body.type);

        return {
          success: true,
          message: "OTP verified successfully",
        };
      } catch (error) {
        return {
          success: false,
          error: (error as Error).message,
        };
      }
    },
    {
      body: t.Object({
        identifier: t.String(),
        otp: t.String(),
        type: t.Union([t.Literal("email"), t.Literal("mobile")]),
      }),
    }
  )
  .post("/logout", async () => {
    return {
      success: true,
      message: "Logged out successfully",
    };
  });
