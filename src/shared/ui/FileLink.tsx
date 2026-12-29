import type { ReactNode } from "react";
import { apiBlob, isServerFile } from "@/shared/api/api";

/** Opens a document in a new tab, fetching it first when it needs the sign-in. */
export default function FileLink({
  url,
  className,
  children,
}: {
  url: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className={className}
      onClick={(e) => {
        if (!isServerFile(url)) return;
        e.preventDefault();
        // Opened now, while the click still allows it, and filled in after.
        const tab = window.open("", "_blank");
        apiBlob(url).then(
          (blob) => tab?.location.replace(URL.createObjectURL(blob)),
          () => tab?.close()
        );
      }}
    >
      {children}
    </a>
  );
}
