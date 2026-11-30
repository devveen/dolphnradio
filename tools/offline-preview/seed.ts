/** Test fixtures for screenshots. Clearly test data: example.test addresses. */
import { pgNow } from "./shims/db";

export function seed() {
  const at = (minsAgo: number) => pgNow(new Date(Date.now() - minsAgo * 60000));
  let seq = 0;
  const id = () => ++seq;
  return {
    seq: 0,
    club_members: [
      { id: id(), name: "Tolu A.", email: "tolu@example.test", note: "Mix engineer, Yaba", created_at: at(4000) },
      { id: id(), name: "Kemi O.", email: "kemi@example.test", note: "Listener", created_at: at(900) },
      { id: id(), name: "Ifeanyi", email: "ife@example.test", note: "Producer", created_at: at(60) },
    ],
    track_shares: [
      { id: id(), name: "Tolu A.", email: "tolu@example.test", link: "https://soundcloud.com/example/test-bounce", what: "Test bounce: Lekki at night", why: "The low end sits under the vocal without a sidechain. Check the second chorus.", credits: "Prod. Tolu A., vocal Kemi O.", status: "pending", created_at: at(300) },
      { id: id(), name: "Ifeanyi", email: "ife@example.test", link: "https://open.spotify.com/track/example", what: "Test pick: Ojuelegba reference", why: "A reference for how dry a lead can stay in a busy beat.", credits: "Wizkid. Shared for reference.", status: "accepted", created_at: at(2000) },
    ],
    club_notes: [
      { id: id(), subject: "session:open-on-omo", name: "Kemi O.", body: "The vocal is forward of the snare for the whole first verse. The doubles come in late on purpose.", hidden: false, created_at: at(180) },
      { id: id(), subject: "session:open-on-omo", name: "Tolu A.", body: "Top end on the hook is bright but it never gets harsh on the shared headphones.", hidden: false, created_at: at(45) },
      { id: id(), subject: "release:omo-to-sexy", name: "Ifeanyi", body: "The first file on the playlist. The kick and the bass share the same space and it works.", hidden: false, created_at: at(600) },
      { id: id(), subject: "article:how-the-desk-is-set", name: "Kemi O.", body: "One pair of headphones is the rule that changed how I listen.", hidden: false, created_at: at(1500) },
    ],
    member_articles: [
      { id: id(), name: "Tolu A.", email: "tolu@example.test", title: "Test piece: Gain staging before the room", kicker: "Mixing", dek: "Set the levels before anyone presses play.", body: "Start with the faders at zero.\n\n## The rule\n\n- Peaks under -6\n- No limiter on the bus", status: "pending", created_at: at(240) },
    ],
    articles: [],
    __seq: 0,
  };
}
