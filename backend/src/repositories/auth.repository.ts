import { prisma } from "../infrastructure/prisma.js";

class AuthRepository {
  static findByUsername = async (username: string) => {
    return prisma.user.findFirst({
      where: { username: { equals: username, mode: "insensitive" } },
    });
  };

  static findById = async (id: string) => {
    return prisma.user.findUnique({
      where: { id },
    });
  };
}

export default AuthRepository;
