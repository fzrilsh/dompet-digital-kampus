import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { AppError } from "../middlewares/error-handler.middleware.js";
import AuthRepository from "../repositories/auth.repository.js";
import type { AuthenticatedUser } from "../types/express.js";
import { loginSchema } from "../validators/auth.validator.js";

const DUMMY_HASH = bcrypt.hashSync("dummy-password-untuk-timing", 10);

const toAuthenticatedUser = (user: { id: string; username: string; fullName: string; role: string }) => {
  return {
    id: user.id,
    username: user.username,
    fullName: user.fullName,
    role: user.role as AuthenticatedUser["role"],
  };
};

class AuthService {
  static login = async (data: unknown) => {
    const { username, password } = loginSchema.parse(data);

    const existingUser = await AuthRepository.findByUsername(username);
    const isPasswordValid = await bcrypt.compare(password, existingUser?.passwordHash ?? DUMMY_HASH);

    if (!existingUser || !isPasswordValid || !existingUser.isActive) {
      throw new AppError(401, "INVALID_CREDENTIALS", "Login gagal", "Username atau password salah.");
    }

    const user = toAuthenticatedUser(existingUser);

    const accessToken = jwt.sign(
      { username: user.username, fullName: user.fullName, role: user.role },
      env.JWT_SECRET,
      {
        subject: user.id,
        expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"] & string,
        algorithm: "HS256",
      },
    );

    const { exp } = jwt.decode(accessToken) as { exp: number };

    return {
      accessToken,
      expiresAt: new Date(exp * 1000).toISOString(),
      user,
    };
  };

  static me = async (userId: string) => {
    const existingUser = await AuthRepository.findById(userId);

    if (!existingUser || !existingUser.isActive) {
      throw new AppError(401, "UNAUTHENTICATED", "Belum login", "Sesi tidak valid. Silakan login ulang.");
    }

    return toAuthenticatedUser(existingUser);
  };
}

export default AuthService;
