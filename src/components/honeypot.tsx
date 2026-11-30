/** Hidden from people and screen readers; bots that fill every field trip it. */
export function Honeypot() {
  return (
    <div aria-hidden="true" className="honeypot">
      <label>
        Website
        <input name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
      </label>
    </div>
  );
}
