import type { BanInfo } from "../lib/moderation";
import { Icon } from "./ui";

export function BanNotice({ ban }: { ban: BanInfo }) {
  return (
    <div className="ban-banner" role="status">
      <span className="ban-banner-icon">
        <Icon name="lock" size={18} />
      </span>
      <div>
        <strong>Your account is banned.</strong>
        <p>
          {ban.reason ? `Reason: ${ban.reason}` : "No reason was given."} You cannot post, comment, like, follow,
          publish sets or edit your profile. You can still use your collection tracker.
        </p>
      </div>
    </div>
  );
}
