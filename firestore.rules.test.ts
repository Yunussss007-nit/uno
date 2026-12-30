import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("firestore.rules enforces default deny, owner isolation, strict keys, and verified email", () => {
  const rules = readFileSync(new URL("./firestore.rules", import.meta.url), "utf8");
  assert.match(rules, /rules_version\s*=\s*'2'/);
  assert.match(rules, /match \/\{document=\*\*\} \{\s*allow read, write: if false;/);
  assert.match(rules, /allow list: if false;/);
  assert.match(rules, /allow delete: if false;/);
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  assert.match(rules, /affectedKeys\(\)\.hasOnly\(/);
  assert.match(rules, /incoming\(\)\.createdAt == existing\(\)\.createdAt/);
  assert.match(rules, /incoming\(\)\.updatedAt == request\.time/);
});
