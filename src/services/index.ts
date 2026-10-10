import { MockFieldOpsService } from "./mock/MockFieldOpsService";
import type { FieldOpsService } from "./contracts";
export const createServices = (): FieldOpsService => new MockFieldOpsService();
