import { HONEYPOT_FIELD } from "@/lib/forum/rules";

/**
 * A field people never see and robots fill in (plan 4.6). Out of the tab order
 * and hidden from screen readers; a filled-in value refuses the form.
 */
export function Honeypot() {
  return (
    <div aria-hidden="true" className="absolute -left-[10000px] h-px w-px overflow-hidden">
      <label>
        Site
        <input type="text" name={HONEYPOT_FIELD} tabIndex={-1} autoComplete="off" defaultValue="" />
      </label>
    </div>
  );
}
