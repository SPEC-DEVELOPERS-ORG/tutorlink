import { AuthNavigator } from '../src/navigation/AuthNavigator';
import { ParentNavigator } from '../src/navigation/ParentNavigator';
import { TutorNavigator } from '../src/navigation/TutorNavigator';
import { RootNavigator } from '../src/navigation/RootNavigator';

describe('mobile navigation modules', () => {
  test('exports auth, parent, tutor, and root navigators', () => {
    expect(AuthNavigator).toBeDefined();
    expect(ParentNavigator).toBeDefined();
    expect(TutorNavigator).toBeDefined();
    expect(RootNavigator).toBeDefined();
  });
});