import { describe, expect, it } from "vitest";

import {
  isPipelineTerminal,
  nextMediaPipelineState,
  pipelineToModerationStatus,
} from "./media-upload-pipeline";

describe("nextMediaPipelineState", () => {
  it("follows the complete edit -> upload -> NSFW review flow", () => {
    let state = nextMediaPipelineState(undefined, "START_EDITING");
    expect(state).toBe("EDITING");
    state = nextMediaPipelineState(state, "CONFIRM_EDIT");
    expect(state).toBe("PROCESSING");
    state = nextMediaPipelineState(state, "UPLOAD_START");
    expect(state).toBe("UPLOADING");
    state = nextMediaPipelineState(state, "BYTES_SENT");
    expect(state).toBe("NSFW_REVIEW");
    state = nextMediaPipelineState(state, "APPROVED");
    expect(state).toBe("APPROVED");
    expect(isPipelineTerminal(state)).toBe(true);
    expect(pipelineToModerationStatus(state)).toBe("allowed");
  });

  it("keeps a rejected image blocked and terminal", () => {
    const state = nextMediaPipelineState("NSFW_REVIEW", "REJECTED");
    expect(state).toBe("REJECTED");
    expect(isPipelineTerminal(state)).toBe(true);
    expect(pipelineToModerationStatus(state)).toBe("prohibited");
    expect(nextMediaPipelineState(state, "APPROVED")).toBe("REJECTED");
  });

  it("marks technical failures and allows retry only from FAILED", () => {
    const failed = nextMediaPipelineState("NSFW_REVIEW", "FAILED");
    expect(failed).toBe("FAILED");
    expect(pipelineToModerationStatus(failed)).toBe("blocked");
    expect(nextMediaPipelineState(failed, "RETRY")).toBe("UPLOADING");
    expect(nextMediaPipelineState("APPROVED", "RETRY")).toBe("APPROVED");
  });

  it("does not skip the editing step for a newly selected image", () => {
    expect(nextMediaPipelineState(undefined, "START_EDITING")).toBe("EDITING");
    expect(nextMediaPipelineState("SELECTED", "CONFIRM_EDIT")).toBe("PROCESSING");
    expect(nextMediaPipelineState("EDITING", "APPROVED")).toBe("EDITING");
    expect(pipelineToModerationStatus("EDITING")).toBe("checking");
    expect(pipelineToModerationStatus(undefined)).toBeUndefined();
  });
});
