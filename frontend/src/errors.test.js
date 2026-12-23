import assert from "node:assert/strict";
import test from "node:test";
import { errorMessage } from "./errors.js";

test("keeps string details", () => assert.equal(errorMessage("Nope"), "Nope"));
test("formats validation errors", () => {
  const detail = [{ loc: ["body", "message"], msg: "Too long" }];
  assert.equal(errorMessage(detail), "message: Too long");
});
test("falls back when there is no detail", () => assert.equal(errorMessage(undefined, "Failed"), "Failed"));
