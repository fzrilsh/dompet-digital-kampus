export interface AuthenticatedUser {
  id: string;
  username: string;
  fullName: string;
  role: "ADMIN" | "USER";
}

declare module "express-serve-static-core" {
  interface Request {
    user?: AuthenticatedUser;
  }
}
