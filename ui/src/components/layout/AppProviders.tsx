"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Suspense } from "react";

import ChatwootWidget from "@/components/ChatwootWidget";
import AppLayout from "@/components/layout/AppLayout";
import PostHogIdentify from "@/components/PostHogIdentify";
import ReoProvider from "@/components/ReoProvider";
import SpinLoader from "@/components/SpinLoader";
import { Toaster } from "@/components/ui/sonner";
import { AccessProvider } from "@/context/AccessContext";
import { AppConfigProvider } from "@/context/AppConfigContext";
import { DograhAccountProvider } from "@/context/DograhAccountContext";
import { OnboardingProvider } from "@/context/OnboardingContext";
import { OrgConfigProvider } from "@/context/OrgConfigContext";
import { TelephonyConfigWarningsProvider } from "@/context/TelephonyConfigWarningsContext";
import { AuthProvider } from "@/lib/auth";

/** Everything a page of the app needs around it: sign-in, workspace and layout. */
export function AppProviders({ children, reoClientId }: { children: ReactNode; reoClientId?: string }) {
  // `/` renders only the landing page (members are redirected on the server).
  // It needs none of this, and arrives as finished HTML without it.
  if (usePathname() === "/") return children;
  return (
    <AuthProvider>
      <AppConfigProvider>
        <Suspense fallback={<SpinLoader />}>
          <OrgConfigProvider>
            <AccessProvider>
            <TelephonyConfigWarningsProvider>
              <OnboardingProvider>
                <DograhAccountProvider>
                  <PostHogIdentify />
                  {reoClientId ? <ReoProvider clientId={reoClientId} /> : null}
                  <AppLayout>
                    {children}
                  </AppLayout>
                  <Toaster />
                  <ChatwootWidget />
                </DograhAccountProvider>
              </OnboardingProvider>
            </TelephonyConfigWarningsProvider>
            </AccessProvider>
          </OrgConfigProvider>
        </Suspense>
      </AppConfigProvider>
    </AuthProvider>
  );
}
