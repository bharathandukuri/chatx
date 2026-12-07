import { useTheme } from "@/components/theme-provider";
import { Toaster as Sonner, type ToasterProps } from "sonner";
import {
  CircleCheckIcon,
  InfoIcon,
  TriangleAlertIcon,
  OctagonXIcon,
  Loader2Icon,
} from "lucide-react";
import { useMediaQuery } from "@/hooks/use-media-query";
import { getToasterLayoutProps, MOBILE_VIEWPORT_QUERY } from "@/lib/layout-utils";

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme();
  const isMobile = useMediaQuery(MOBILE_VIEWPORT_QUERY);
  const layoutProps = getToasterLayoutProps(isMobile);

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group z-(--z-toast)"
      position={layoutProps.position}
      closeButton={layoutProps.closeButton}
      mobileOffset={layoutProps.mobileOffset}
      swipeDirections={isMobile ? layoutProps.swipeDirections : undefined}
      icons={{
        success: <CircleCheckIcon className="size-4 text-success" />,
        info: <InfoIcon className="size-4" />,
        warning: <TriangleAlertIcon className="size-4" />,
        error: <OctagonXIcon className="size-4 text-destructive" />,
        loading: (
          <Loader2Icon className="size-4 animate-spin motion-reduce:animate-none" />
        ),
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--success-bg": "var(--popover)",
          "--success-text": "var(--popover-foreground)",
          "--success-border": "var(--success)",
          "--error-bg": "var(--destructive-soft)",
          "--error-text": "var(--destructive-soft-foreground)",
          "--error-border": "var(--destructive)",
          "--border-radius": "var(--radius-xl)",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "cn-toast shadow-lg",
          closeButton:
            "!border !border-border !bg-popover !text-muted-foreground hover:!bg-muted hover:!text-foreground focus-visible:!ring-2 focus-visible:!ring-ring",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
