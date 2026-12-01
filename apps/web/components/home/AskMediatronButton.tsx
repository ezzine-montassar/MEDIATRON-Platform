"use client";

import { Button } from "@/components/ui/Button";
import { MagneticButton } from "@/components/motion/MagneticButton";
import { openChat } from "@/lib/chat/openChat";

/** Home CTA — opens the site-wide assistant widget instead of navigating to a
 * separate page. */
export function AskMediatronButton() {
  return (
    <MagneticButton>
      <Button
        type="button"
        onClick={() => openChat()}
        variant="outline"
        size="lg"
        className="border-mist-50/25 text-mist-50 hover:bg-mist-50/10"
      >
        Ask MEDIATRON
      </Button>
    </MagneticButton>
  );
}
