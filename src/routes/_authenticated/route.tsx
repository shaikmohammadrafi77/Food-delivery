import { Outlet, createFileRoute, redirect } from "@tanstack/react-router";

// Signed-in pages. Their data is read in the browser as the signed-in account, so this subtree renders client-side only.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: ({ context }) => {
    if (!context.session) throw redirect({ to: "/auth" });
    return { userId: context.session.user.id };
  },
  component: () => <Outlet />,
});
