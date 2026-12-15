import { OpenAPIRegistry, OpenApiGeneratorV31, extendZodWithOpenApi } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";

extendZodWithOpenApi(z);

// Setiap endpoint baru didaftarkan ke registry ini agar muncul di Swagger UI
// dan di docs/api/openapi.json.
export const registry = new OpenAPIRegistry();

export const bearerAuth = registry.registerComponent("securitySchemes", "bearerAuth", {
  type: "http",
  scheme: "bearer",
  bearerFormat: "JWT",
});

export const IdempotencyKeyHeader = registry.registerParameter(
  "IdempotencyKey",
  z.uuid().openapi({
    param: {
      name: "Idempotency-Key",
      in: "header",
      required: true,
    },
    description: "UUID v4 unik per aksi mutasi untuk menjamin idempotency.",
    example: "6f1c2b7e-8a3d-4f5e-9b1a-2c3d4e5f6a7b",
  }),
);

const replayedResponseHeaders = {
  "Idempotent-Replayed": {
    description: "Bernilai true saat respons berasal dari replay idempotency.",
    schema: {
      type: "string" as const,
      enum: ["true"],
    },
  },
};

const uuidExample = "6f1c2b7e-8a3d-4f5e-9b1a-2c3d4e5f6a7b";
const timestampExample = "2026-12-10T03:15:00.000Z";

export const ProblemDetailsSchema = registry.register(
  "ProblemDetails",
  z.object({
    type: z.string().openapi({ example: "about:blank" }),
    title: z.string().openapi({ example: "Input tidak valid" }),
    status: z.number().int().openapi({ example: 400 }),
    detail: z.string().openapi({ example: "Periksa kembali isian kamu." }),
    code: z.string().openapi({ example: "VALIDATION_ERROR" }),
    errors: z.record(z.string(), z.array(z.string())).optional(),
  }),
);

export function problemResponse(description: string) {
  return {
    description,
    content: { "application/problem+json": { schema: ProblemDetailsSchema } },
  };
}

const RoleSchema = registry.register("Role", z.enum(["USER", "ADMIN"]));
const TransactionTypeSchema = registry.register("TransactionType", z.enum(["TRANSFER", "TOPUP"]));
const DirectionSchema = registry.register("Direction", z.enum(["IN", "OUT"]));

const UserSchema = registry.register(
  "User",
  z.object({
    id: z.uuid().openapi({ example: uuidExample }),
    username: z.string().openapi({ example: "andi" }),
    fullName: z.string().openapi({ example: "Andi Pratama" }),
    role: RoleSchema,
  }),
);

const UserSummarySchema = registry.register(
  "UserSummary",
  z.object({
    id: z.uuid().openapi({ example: uuidExample }),
    username: z.string().openapi({ example: "kantin" }),
    fullName: z.string().openapi({ example: "Kantin Kampus" }),
  }),
);

const InitiatorSummarySchema = registry.register(
  "InitiatorSummary",
  z.object({
    id: z.uuid().openapi({ example: uuidExample }),
    username: z.string().openapi({ example: "andi" }),
  }),
);

const LoginRequestSchema = registry.register(
  "LoginRequest",
  z.object({
    username: z.string().trim().min(1).max(50).openapi({ example: "andi" }),
    password: z.string().min(1).max(72).openapi({ example: "User123!" }),
  }),
);

const LoginResponseSchema = registry.register(
  "LoginResponse",
  z.object({
    accessToken: z.string().openapi({ example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." }),
    expiresAt: z.iso.datetime().openapi({ example: timestampExample }),
    user: UserSchema,
  }),
);

const WalletSchema = registry.register(
  "Wallet",
  z.object({
    walletId: z.uuid().openapi({ example: uuidExample }),
    balance: z.number().int().min(0).openapi({ example: 150000 }),
    updatedAt: z.iso.datetime().openapi({ example: timestampExample }),
  }),
);

const TransferRequestSchema = registry.register(
  "TransferRequest",
  z.object({
    recipientUserId: z.uuid().openapi({ example: uuidExample }),
    amount: z.number().int().min(1).max(5_000_000).openapi({ example: 15000 }),
    note: z.string().max(140).nullable().optional().openapi({ example: "Nasi goreng" }),
  }),
);

const TransferResponseSchema = registry.register(
  "TransferResponse",
  z.object({
    transactionId: z.uuid().openapi({ example: uuidExample }),
    type: z.literal("TRANSFER"),
    amount: z.number().int().openapi({ example: 15000 }),
    note: z.string().nullable().openapi({ example: "Nasi goreng" }),
    recipient: UserSummarySchema,
    senderBalanceAfter: z.number().int().openapi({ example: 135000 }),
    createdAt: z.iso.datetime().openapi({ example: timestampExample }),
  }),
);

const MyTransactionSchema = registry.register(
  "MyTransaction",
  z.object({
    transactionId: z.uuid().openapi({ example: uuidExample }),
    type: TransactionTypeSchema,
    direction: DirectionSchema,
    amount: z.number().int().openapi({ example: 15000 }),
    counterparty: z.union([UserSummarySchema, z.null()]),
    note: z.string().nullable().openapi({ example: "Nasi goreng" }),
    createdAt: z.iso.datetime().openapi({ example: timestampExample }),
  }),
);

const AdminUserSchema = registry.register(
  "AdminUser",
  z.object({
    id: z.uuid().openapi({ example: uuidExample }),
    username: z.string().openapi({ example: "andi" }),
    fullName: z.string().openapi({ example: "Andi Pratama" }),
    role: RoleSchema,
    isActive: z.boolean().openapi({ example: true }),
    balance: z.number().int().nullable().openapi({ example: 135000 }),
  }),
);

const TopupRequestSchema = registry.register(
  "TopupRequest",
  z.object({
    userId: z.uuid().openapi({ example: uuidExample }),
    amount: z.number().int().min(1_000).max(10_000_000).openapi({ example: 200000 }),
    note: z.string().max(140).nullable().optional().openapi({ example: "Setor tunai loket" }),
  }),
);

const TopupResponseSchema = registry.register(
  "TopupResponse",
  z.object({
    transactionId: z.uuid().openapi({ example: uuidExample }),
    type: z.literal("TOPUP"),
    amount: z.number().int().openapi({ example: 200000 }),
    note: z.string().nullable().openapi({ example: "Setor tunai loket" }),
    user: UserSummarySchema,
    balanceAfter: z.number().int().openapi({ example: 335000 }),
    createdAt: z.iso.datetime().openapi({ example: timestampExample }),
  }),
);

const AdminTransactionSchema = registry.register(
  "AdminTransaction",
  z.object({
    transactionId: z.uuid().openapi({ example: uuidExample }),
    type: TransactionTypeSchema,
    amount: z.number().int().openapi({ example: 15000 }),
    sender: z.union([UserSummarySchema, z.null()]),
    receiver: UserSummarySchema,
    initiatedBy: InitiatorSummarySchema,
    note: z.string().nullable().openapi({ example: "Nasi goreng" }),
    createdAt: z.iso.datetime().openapi({ example: timestampExample }),
  }),
);

function registerPagedSchema<T extends z.ZodType>(name: string, itemSchema: T) {
  return registry.register(
    name,
    z.object({
      items: z.array(itemSchema),
      page: z.number().int().min(1).openapi({ example: 1 }),
      pageSize: z.number().int().min(1).max(100).openapi({ example: 20 }),
      totalItems: z.number().int().min(0).openapi({ example: 2 }),
      totalPages: z.number().int().min(0).openapi({ example: 1 }),
    }),
  );
}

const PagedMyTransactionsSchema = registerPagedSchema("PagedMyTransactions", MyTransactionSchema);
const PagedAdminUsersSchema = registerPagedSchema("PagedAdminUsers", AdminUserSchema);
const PagedAdminTransactionsSchema = registerPagedSchema("PagedAdminTransactions", AdminTransactionSchema);

const paginationQueryShape = {
  page: z.number().int().min(1).default(1).optional().openapi({
    description: "Nomor halaman (mulai dari 1).",
    example: 1,
  }),
  pageSize: z.number().int().min(1).max(100).default(20).optional().openapi({
    description: "Jumlah item per halaman (1 sampai 100).",
    example: 20,
  }),
};

const securedRoute = [{ [bearerAuth.name]: [] }];

const HealthSchema = registry.register(
  "Health",
  z.object({
    status: z.enum(["ok", "error"]),
    database: z.enum(["up", "down"]),
  }),
);

// E1: Login
registry.registerPath({
  method: "post",
  path: "/api/auth/login",
  tags: ["Auth"],
  summary: "Login dan terbitkan JWT (E1)",
  request: {
    body: {
      required: true,
      content: { "application/json": { schema: LoginRequestSchema } },
    },
  },
  responses: {
    200: {
      description: "Login berhasil",
      content: { "application/json": { schema: LoginResponseSchema } },
    },
    400: problemResponse("Input login tidak valid (VALIDATION_ERROR)"),
    401: problemResponse("Username, password salah, atau akun nonaktif (INVALID_CREDENTIALS)"),
  },
});

// E2: Profil akun login
registry.registerPath({
  method: "get",
  path: "/api/auth/me",
  tags: ["Auth"],
  summary: "Profil akun yang sedang login (E2)",
  security: securedRoute,
  responses: {
    200: {
      description: "Data akun terautentikasi",
      content: { "application/json": { schema: UserSchema } },
    },
    401: problemResponse("Token tidak ada, tidak valid, atau kedaluwarsa (UNAUTHENTICATED)"),
  },
});

// E3: Saldo dompet sendiri
registry.registerPath({
  method: "get",
  path: "/api/me/wallet",
  tags: ["User"],
  summary: "Saldo dompet akun USER (E3)",
  security: securedRoute,
  responses: {
    200: {
      description: "Saldo dompet pengguna",
      content: { "application/json": { schema: WalletSchema } },
    },
    401: problemResponse("Belum login atau token tidak valid (UNAUTHENTICATED)"),
    403: problemResponse("Role bukan USER (FORBIDDEN)"),
    404: problemResponse("Dompet belum ditemukan (WALLET_NOT_FOUND)"),
  },
});

// E4: Cari calon penerima transfer
registry.registerPath({
  method: "get",
  path: "/api/me/recipients",
  tags: ["User"],
  summary: "Daftar calon penerima transfer aktif role USER (E4)",
  security: securedRoute,
  request: {
    query: z.object({
      search: z.string().max(50).optional().openapi({
        description: "Kata kunci awal username atau bagian dari fullName (maks. 50 karakter).",
        example: "kan",
      }),
    }),
  },
  responses: {
    200: {
      description: "Maksimal 10 calon penerima urut username ascending",
      content: { "application/json": { schema: z.array(UserSummarySchema) } },
    },
    400: problemResponse("Query search melebihi 50 karakter (VALIDATION_ERROR)"),
    401: problemResponse("Belum login atau token tidak valid (UNAUTHENTICATED)"),
    403: problemResponse("Role bukan USER (FORBIDDEN)"),
  },
});

// E5: Kirim saldo (idempotent)
registry.registerPath({
  method: "post",
  path: "/api/me/transfers",
  tags: ["User"],
  summary: "Kirim saldo ke pengguna lain dengan Idempotency-Key (E5)",
  security: securedRoute,
  request: {
    headers: [IdempotencyKeyHeader],
    body: {
      required: true,
      content: { "application/json": { schema: TransferRequestSchema } },
    },
  },
  responses: {
    201: {
      description: "Transfer baru berhasil diproses",
      content: { "application/json": { schema: TransferResponseSchema } },
    },
    200: {
      description: "Replay request idempotent dengan key dan payload yang sama",
      headers: replayedResponseHeaders,
      content: { "application/json": { schema: TransferResponseSchema } },
    },
    400: problemResponse("Header Idempotency-Key hilang (IDEMPOTENCY_KEY_MISSING), payload tidak valid (VALIDATION_ERROR), atau transfer ke diri sendiri (SELF_TRANSFER)"),
    401: problemResponse("Belum login atau token tidak valid (UNAUTHENTICATED)"),
    403: problemResponse("Role bukan USER atau akun pengirim tidak aktif (FORBIDDEN)"),
    404: problemResponse("Penerima tidak ditemukan, nonaktif, atau bukan USER (RECIPIENT_NOT_FOUND)"),
    422: problemResponse("Saldo tidak cukup (INSUFFICIENT_BALANCE) atau key dipakai ulang dengan isi berbeda (IDEMPOTENCY_KEY_REUSED)"),
    500: problemResponse("Kesalahan server atau simulasi kegagalan; saldo di-rollback (INTERNAL_ERROR)"),
  },
});

// E6: Riwayat transaksi sendiri
registry.registerPath({
  method: "get",
  path: "/api/me/transactions",
  tags: ["User"],
  summary: "Riwayat transaksi dompet milik sendiri (E6)",
  security: securedRoute,
  request: {
    query: z.object(paginationQueryShape),
  },
  responses: {
    200: {
      description: "Daftar riwayat transaksi berhalaman urut terbaru",
      content: { "application/json": { schema: PagedMyTransactionsSchema } },
    },
    400: problemResponse("Parameter paging tidak valid (VALIDATION_ERROR)"),
    401: problemResponse("Belum login atau token tidak valid (UNAUTHENTICATED)"),
    403: problemResponse("Role bukan USER (FORBIDDEN)"),
    404: problemResponse("Dompet belum ditemukan (WALLET_NOT_FOUND)"),
  },
});

// E7: Daftar pengguna dan saldo (Admin)
registry.registerPath({
  method: "get",
  path: "/api/admin/users",
  tags: ["Admin"],
  summary: "Daftar pengguna dan saldonya (E7)",
  security: securedRoute,
  request: {
    query: z.object({
      search: z.string().max(50).optional().openapi({
        description: "Kata kunci username atau fullName (maks. 50 karakter).",
        example: "andi",
      }),
      ...paginationQueryShape,
    }),
  },
  responses: {
    200: {
      description: "Daftar pengguna beserta saldo (null untuk ADMIN)",
      content: { "application/json": { schema: PagedAdminUsersSchema } },
    },
    400: problemResponse("Query pencarian atau paging tidak valid (VALIDATION_ERROR)"),
    401: problemResponse("Belum login atau token tidak valid (UNAUTHENTICATED)"),
    403: problemResponse("Role bukan ADMIN (FORBIDDEN)"),
  },
});

// E8: Top up saldo pengguna (Admin, idempotent)
registry.registerPath({
  method: "post",
  path: "/api/admin/topups",
  tags: ["Admin"],
  summary: "Top up saldo pengguna dengan Idempotency-Key (E8)",
  security: securedRoute,
  request: {
    headers: [IdempotencyKeyHeader],
    body: {
      required: true,
      content: { "application/json": { schema: TopupRequestSchema } },
    },
  },
  responses: {
    201: {
      description: "Top up baru berhasil diproses",
      content: { "application/json": { schema: TopupResponseSchema } },
    },
    200: {
      description: "Replay request idempotent dengan key dan payload yang sama",
      headers: replayedResponseHeaders,
      content: { "application/json": { schema: TopupResponseSchema } },
    },
    400: problemResponse("Header Idempotency-Key hilang (IDEMPOTENCY_KEY_MISSING) atau payload tidak valid (VALIDATION_ERROR)"),
    401: problemResponse("Belum login atau token tidak valid (UNAUTHENTICATED)"),
    403: problemResponse("Role bukan ADMIN (FORBIDDEN)"),
    404: problemResponse("Target user tidak ditemukan, nonaktif, atau ber-role ADMIN (USER_NOT_FOUND)"),
    422: problemResponse("Idempotency-Key dipakai ulang untuk payload berbeda (IDEMPOTENCY_KEY_REUSED)"),
  },
});

// E9: Semua transaksi (Admin)
registry.registerPath({
  method: "get",
  path: "/api/admin/transactions",
  tags: ["Admin"],
  summary: "Semua transaksi dengan filter tipe, user, dan tanggal WIB (E9)",
  security: securedRoute,
  request: {
    query: z.object({
      type: TransactionTypeSchema.optional().openapi({
        description: "Filter jenis transaksi (TRANSFER atau TOPUP).",
      }),
      userId: z.uuid().optional().openapi({
        description: "Filter transaksi yang melibatkan userId sebagai pengirim, penerima, atau inisiator.",
        example: uuidExample,
      }),
      from: z.iso.date().optional().openapi({
        description: "Tanggal awal WIB (YYYY-MM-DD, inklusif).",
        example: "2026-12-01",
      }),
      to: z.iso.date().optional().openapi({
        description: "Tanggal akhir WIB (YYYY-MM-DD, inklusif).",
        example: "2026-12-10",
      }),
      ...paginationQueryShape,
    }),
  },
  responses: {
    200: {
      description: "Daftar semua transaksi berhalaman urut terbaru",
      content: { "application/json": { schema: PagedAdminTransactionsSchema } },
    },
    400: problemResponse("Filter atau paging tidak valid (VALIDATION_ERROR)"),
    401: problemResponse("Belum login atau token tidak valid (UNAUTHENTICATED)"),
    403: problemResponse("Role bukan ADMIN (FORBIDDEN)"),
  },
});

// E10: Health check
registry.registerPath({
  method: "get",
  path: "/health",
  tags: ["Health"],
  summary: "Cek kesehatan server dan koneksi PostgreSQL (E10)",
  responses: {
    200: {
      description: "Server dan database berjalan",
      content: { "application/json": { schema: HealthSchema, example: { status: "ok", database: "up" } } },
    },
    503: {
      description: "Database tidak bisa dihubungi",
      content: { "application/json": { schema: HealthSchema, example: { status: "error", database: "down" } } },
    },
  },
});

export function generateOpenApiDocument() {
  return new OpenApiGeneratorV31(registry.definitions).generateDocument({
    openapi: "3.1.0",
    info: {
      title: "Dompet Digital Kampus API",
      version: "1.0.0",
      description: "Kontrak lengkap ada di docs/api/api-contract.md. Semua error memakai format application/problem+json.",
    },
  });
}
