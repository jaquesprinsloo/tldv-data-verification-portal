import { describe, expect, it } from "bun:test";
import {
  DEMO_EMPLOYEE_CHECK_ROWS,
  EMPLOYEE_CHECK_GUIDE_DEMO_CUES,
  EMPLOYEE_CHECK_GUIDE_STEPS,
  getActiveEmployeeCheckDemoAction,
  getActiveEmployeeCheckGuideStep,
} from "./employeeCheckGuideSteps.ts";

describe("Employee Check audio guide timeline", () => {
  it("covers the full 105s recording without gaps or overlaps", () => {
    expect(EMPLOYEE_CHECK_GUIDE_STEPS.length).toBe(10);
    expect(EMPLOYEE_CHECK_GUIDE_STEPS[0].start).toBe(0);
    for (let i = 1; i < EMPLOYEE_CHECK_GUIDE_STEPS.length; i++) {
      expect(EMPLOYEE_CHECK_GUIDE_STEPS[i].start).toBe(EMPLOYEE_CHECK_GUIDE_STEPS[i - 1].end);
      expect(EMPLOYEE_CHECK_GUIDE_STEPS[i].end).toBeGreaterThan(EMPLOYEE_CHECK_GUIDE_STEPS[i].start);
    }
    expect(getActiveEmployeeCheckGuideStep(EMPLOYEE_CHECK_GUIDE_STEPS, 0)?.target).toBe("everyone-card");
    expect(getActiveEmployeeCheckGuideStep(EMPLOYEE_CHECK_GUIDE_STEPS, 15)?.target).toBe("everyone-search");
    expect(getActiveEmployeeCheckGuideStep(EMPLOYEE_CHECK_GUIDE_STEPS, 45)?.target).toBe("download-template");
    expect(getActiveEmployeeCheckGuideStep(EMPLOYEE_CHECK_GUIDE_STEPS, 72)?.target).toBe("results-matched");
    expect(getActiveEmployeeCheckGuideStep(EMPLOYEE_CHECK_GUIDE_STEPS, 85)?.target).toBe("results-unmatched");
    expect(getActiveEmployeeCheckGuideStep(EMPLOYEE_CHECK_GUIDE_STEPS, 98)?.target).toBe("results-export");
    expect(getActiveEmployeeCheckGuideStep(EMPLOYEE_CHECK_GUIDE_STEPS, -1)).toBeNull();
    expect(getActiveEmployeeCheckGuideStep(EMPLOYEE_CHECK_GUIDE_STEPS, 110)).toBeNull();
  });

  it("triggers interactive demo cues at the right moments and includes both matched and unmatched demo staff", () => {
    expect(getActiveEmployeeCheckDemoAction(EMPLOYEE_CHECK_GUIDE_DEMO_CUES, 20)).toBe("type-search");
    expect(getActiveEmployeeCheckDemoAction(EMPLOYEE_CHECK_GUIDE_DEMO_CUES, 41)).toBe("click-template");
    expect(getActiveEmployeeCheckDemoAction(EMPLOYEE_CHECK_GUIDE_DEMO_CUES, 48)).toBe("show-template-preview");
    expect(getActiveEmployeeCheckDemoAction(EMPLOYEE_CHECK_GUIDE_DEMO_CUES, 56)).toBe("click-upload");
    expect(getActiveEmployeeCheckDemoAction(EMPLOYEE_CHECK_GUIDE_DEMO_CUES, 60)).toBe("simulate-processing");
    expect(getActiveEmployeeCheckDemoAction(EMPLOYEE_CHECK_GUIDE_DEMO_CUES, 78)).toBe("highlight-matched-download");
    expect(getActiveEmployeeCheckDemoAction(EMPLOYEE_CHECK_GUIDE_DEMO_CUES, 84)).toBe("highlight-unmatched");
    expect(getActiveEmployeeCheckDemoAction(EMPLOYEE_CHECK_GUIDE_DEMO_CUES, 96)).toBe("click-results-export");
    expect(getActiveEmployeeCheckDemoAction(EMPLOYEE_CHECK_GUIDE_DEMO_CUES, 100)).toBe("click-results-bulk");

    const matchedCount = DEMO_EMPLOYEE_CHECK_ROWS.filter((r) => r.matched).length;
    const unmatchedCount = DEMO_EMPLOYEE_CHECK_ROWS.filter((r) => !r.matched).length;
    expect(matchedCount).toBe(3);
    expect(unmatchedCount).toBe(2);
  });
});