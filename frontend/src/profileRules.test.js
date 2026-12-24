import assert from "node:assert/strict";
import { test } from "node:test";
import { missingField } from "./profileRules.js";

const complete = { name: "Asha", course: "B.Des", year: "1st Year", skills: ["Figma", "CSS"], interests: ["AI", "Music"], looking_for: "A mentor" };

test("a complete profile has nothing missing", () => assert.equal(missingField(complete), null));

test("two different skills are needed", () => assert.equal(missingField({ ...complete, skills: ["CSS", "css"] }).step, 1));

test("blank text does not count", () => assert.equal(missingField({ ...complete, looking_for: "  " }).step, 2));
