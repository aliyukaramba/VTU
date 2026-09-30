import "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      accountType: "CONSUMER" | "BUSINESS";
      email?: string | null;
      name?: string | null;
      image?: string | null;
    };
  }

  interface User {
    id: string;
    accountType: "CONSUMER" | "BUSINESS";
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    userId: string;
    accountType: string;
  }
}
