import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { AlertController } from '@ionic/angular/standalone';
import { of } from 'rxjs';
import { WorkoutDetailComponent } from './workout-detail.component';
import { WorkoutService } from '../services/workout.service';
import { WorkoutExercise } from '../models/workoutExercise';

describe('WorkoutDetailComponent', () => {
  let component: WorkoutDetailComponent;
  let fixture: ComponentFixture<WorkoutDetailComponent>;
  let router: { navigate: ReturnType<typeof vi.fn> };
  let alert: {
    present: ReturnType<typeof vi.fn>;
    onDidDismiss: ReturnType<typeof vi.fn>;
  };
  let alertController: { create: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    router = { navigate: vi.fn().mockResolvedValue(true) };
    alert = {
      present: vi.fn().mockResolvedValue(undefined),
      onDidDismiss: vi.fn().mockResolvedValue({ role: 'confirm' }),
    };
    alertController = {
      create: vi.fn().mockResolvedValue(alert),
    };

    await TestBed.configureTestingModule({
      imports: [WorkoutDetailComponent],
      providers: [
        { provide: Router, useValue: router },
        { provide: AlertController, useValue: alertController },
        {
          provide: WorkoutService,
          useValue: { getWorkoutById: vi.fn().mockReturnValue(of(null)) },
        },
      ],
    })
    .compileComponents();

    fixture = TestBed.createComponent(WorkoutDetailComponent);
    fixture.componentRef.setInput('id', 'test-workout');
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('resets a confirmed in-progress workout to the start position', async () => {
    component.currentExerciseIndex.set(0);
    component.currentExercise.set(new WorkoutExercise());

    await component.goBackToAllWorkoutsOrStart();

    expect(alertController.create).toHaveBeenCalledWith(expect.objectContaining({
      header: 'Leave workout?',
      buttons: [
        { text: 'Stay', role: 'cancel' },
        { text: 'Leave', role: 'confirm' },
      ],
    }));
    expect(alert.present).toHaveBeenCalled();
    expect(component.currentExerciseIndex()).toBeNull();
    expect(component.currentExercise()).toBeNull();
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('does not leave when the in-progress workout confirmation is cancelled', async () => {
    alert.onDidDismiss.mockResolvedValue({ role: 'cancel' });
    component.currentExerciseIndex.set(0);

    await component.goBackToAllWorkoutsOrStart();

    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('navigates directly when no workout is in progress', async () => {
    await component.goBackToAllWorkoutsOrStart();

    expect(alertController.create).not.toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith(['/workouts']);
  });
});
