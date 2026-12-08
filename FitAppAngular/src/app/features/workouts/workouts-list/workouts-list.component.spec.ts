import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { WorkoutService } from '../services/workout.service';

import { WorkoutsListComponent } from './workouts-list.component';

describe('WorkoutsListComponent', () => {
  let component: WorkoutsListComponent;
  let fixture: ComponentFixture<WorkoutsListComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WorkoutsListComponent],
      providers: [
        { provide: WorkoutService, useValue: { getWorkouts: vi.fn().mockReturnValue(of([])) } },
      ],
    })
    .compileComponents();

    fixture = TestBed.createComponent(WorkoutsListComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
