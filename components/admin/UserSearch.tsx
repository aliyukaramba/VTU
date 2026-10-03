"use client";

import Link from "next/link";
import { Search } from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Avatar } from "./ui";
import { PagedSearch } from "./PagedSearch";

interface UserRow {
  id: string;
  email: string;
  phoneNumber: string | null;
  status: string;
  firstName: string | null;
  lastName: string | null;
}

export function UserSearch() {
  return (
    <PagedSearch<UserRow>
      endpoint="/api/admin/users"
      icon={Search}
      placeholder="Search by email or phone"
      ariaLabel="Search users"
      noun="users"
      renderRow={(u) => {
        const name = `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim();
        return (
          <Link href={`/admin/users/${u.id}`} className="tap-scale flex items-center gap-3 px-4 py-3 transition-colors hover:bg-black/[0.03]">
            <Avatar name={name || u.email} className="!h-10 !w-10 !text-[13px]" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-semibold">{name || u.email}</p>
              <p className="truncate text-[12px] text-ink-faint">{name ? u.email : u.phoneNumber}</p>
            </div>
            <StatusBadge status={u.status} />
          </Link>
        );
      }}
    />
  );
}
