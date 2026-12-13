# Frontend Development Notes

## TDD commit recording deviations

The frontend was developed using incremental RED-GREEN-REFACTOR
cycles with behavior-focused tests.

During the initial design system development, two Git commit
recording deviations occurred.

### Delayed Button GREEN commit

- RED commit: 1993636
- GREEN commit: 7721941

The Button implementation was completed and tested before
subsequent form component development. However, its GREEN
changes remained in the working tree and were committed later.

Consequently, intermediate commit snapshots may contain
failing Button tests.

### Incorrect Select GREEN commit message

- RED commit: f4192d7
- GREEN implementation commit: 0314e36

The Select GREEN implementation was accidentally committed
using the previous RED commit message.

Inspection of the commit diff confirms that 0314e36 contains
the complete Select implementation.

### Resolution

The original commit history has been preserved for transparency.
No commits were reordered or rewritten.

The final baseline was verified with:

- 53 passing frontend tests
- Successful TypeScript compilation
- Successful ESLint verification
- Successful production build
- AI co-author attribution on all nine frontend commits

Future development cycles will verify staged changes,
commit messages, and working-tree status before proceeding
to the next TDD stage.
