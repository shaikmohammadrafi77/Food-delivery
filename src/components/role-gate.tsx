import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { Notice, PageShell } from "@/components/order-bits";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { homeForRole, type AppRole } from "@/lib/orders";

/** Hides a screen from other account types. Access to the data itself is enforced in the database. */
export function RoleGate({ allow, children }: { allow: AppRole; children: ReactNode }) {
  const { user, role, loading } = useAuth();
  if (loading) return <PageShell>{null}</PageShell>;
  if (user && role === null) {
    return (
      <PageShell>
        <Notice title="Finish setting up your account">
          <p>Choose whether you order, sell or deliver food to continue.</p>
          <Button asChild>
            <Link to="/onboarding">Choose account type</Link>
          </Button>
        </Notice>
      </PageShell>
    );
  }
  if (role !== allow) {
    return (
      <PageShell>
        <Notice title={`This page is for ${allow} accounts`}>
          <p>You're signed in with a different kind of account.</p>
          <Button asChild>
            <Link to={homeForRole(role)}>Go to your home</Link>
          </Button>
        </Notice>
      </PageShell>
    );
  }
  return <>{children}</>;
}

export function noindexHead(title: string, description: string) {
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  };
}
