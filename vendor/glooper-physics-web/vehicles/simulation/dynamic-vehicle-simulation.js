import { PhysicsValidation } from "../../core/physics-validation.js";
import { DynamicVehicleRuntimeStage } from "../dynamic-vehicle-runtime.js";
export class DynamicVehicleSimulation {
    completedStepCountValue = 0n;
    abortedStepCountValue = 0n;
    isStepInProgressValue = false;
    activeStageValue = null;
    get completedStepCount() { return this.completedStepCountValue; }
    get abortedStepCount() { return this.abortedStepCountValue; }
    get isStepInProgress() { return this.isStepInProgressValue; }
    get activeStage() { return this.activeStageValue; }
    step(deltaSeconds, adapter) {
        PhysicsValidation.requirePositive(deltaSeconds, "deltaSeconds");
        if (adapter === null || adapter === undefined)
            throw new TypeError("adapter is required.");
        if (this.isStepInProgressValue) {
            throw new Error("A dynamic vehicle simulation step is already in progress.");
        }
        this.isStepInProgressValue = true;
        this.activeStageValue = null;
        try {
            adapter.beginStep(deltaSeconds);
            this.activeStageValue = DynamicVehicleRuntimeStage.controlInput;
            adapter.applyControlInput();
            this.activeStageValue = DynamicVehicleRuntimeStage.preBodyDynamics;
            adapter.executePreBodyDynamics();
            this.activeStageValue = DynamicVehicleRuntimeStage.bodyCollision;
            adapter.executeBodyCollision();
            this.activeStageValue = DynamicVehicleRuntimeStage.bodyControl;
            adapter.executeBodyControl();
            this.activeStageValue = DynamicVehicleRuntimeStage.suspension;
            adapter.executeSuspension();
            this.activeStageValue = DynamicVehicleRuntimeStage.wheelContactMemory;
            adapter.executeWheelContactMemory();
            this.activeStageValue = DynamicVehicleRuntimeStage.transmission;
            adapter.executeTransmission();
            this.activeStageValue = DynamicVehicleRuntimeStage.wheelForces;
            adapter.executeWheelForces();
            this.activeStageValue = DynamicVehicleRuntimeStage.postWheelDynamics;
            adapter.executePostWheelDynamics();
            this.activeStageValue = DynamicVehicleRuntimeStage.transformPublish;
            adapter.publishTransform();
            adapter.completeStep();
            this.completedStepCountValue += 1n;
        }
        catch (error) {
            this.abortedStepCountValue += 1n;
            adapter.abortStep();
            throw error;
        }
        finally {
            this.activeStageValue = null;
            this.isStepInProgressValue = false;
        }
    }
    resetDiagnostics() {
        if (this.isStepInProgressValue) {
            throw new Error("Simulation diagnostics cannot reset during a vehicle step.");
        }
        this.completedStepCountValue = 0n;
        this.abortedStepCountValue = 0n;
        this.activeStageValue = null;
    }
}
