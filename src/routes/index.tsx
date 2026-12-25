import { createFileRoute } from "@tanstack/react-router";
import { CompanionApp } from "@/components/companion-app";

export const Route = createFileRoute("/")({
  component: CompanionApp,
});
