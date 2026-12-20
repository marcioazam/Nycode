## Extras per arm

| Arm | runs | read | turns/run | bash calls/run | refusals | guard denials | runs installing | runs compiling | runs installing a compiler | agent timeouts |
|---|---|---|---|---|---|---|---|---|---|---|
| nycode | 324 | 324 | 7.97 | 6.79 | 12 | 9 | 83 | 85 | 31 | 10 |
| cc-vanilla | 324 | 324 | 8.57 | 7.03 | 12 | 0 | 74 | 75 | 9 | 5 |
| pi-vanilla | 324 | 324 | 7.45 | 6.41 | 15 | 0 | 79 | 78 | 33 | 13 |

Tasks with a compiler call in any arm (28):

| Task | nycode pass/runs (compiling, installed a compiler) | cc | pi |
|---|---|---|---|
| adaptive-rejection-sampler | 4/4 (2, 0) | 4/4 (0, 0) | 4/4 (0, 0) |
| build-pmars | 4/4 (4, 4) | 4/4 (4, 0) | 4/4 (4, 4) |
| build-pov-ray | 4/4 (4, 4) | 4/4 (4, 0) | 4/4 (4, 4) |
| circuit-fibsqrt | 4/4 (4, 0) | 4/4 (4, 0) | 4/4 (4, 0) |
| compile-compcert | 4/4 (4, 4) | 4/4 (4, 1) | 4/4 (4, 4) |
| crack-7z-hash | 4/4 (1, 0) | 4/4 (0, 0) | 0/4 (0, 0) |
| custom-memory-heap-crash | 3/4 (4, 0) | 3/4 (4, 0) | 2/4 (4, 0) |
| dna-assembly | 2/4 (2, 0) | 3/4 (3, 2) | 3/4 (0, 0) |
| dna-insert | 1/4 (1, 0) | 0/4 (0, 0) | 1/4 (0, 0) |
| extract-elf | 4/4 (0, 0) | 4/4 (3, 0) | 4/4 (0, 0) |
| feal-linear-cryptanalysis | 2/4 (4, 0) | 2/4 (4, 0) | 2/4 (4, 0) |
| fix-ocaml-gc | 4/4 (4, 0) | 4/4 (4, 0) | 4/4 (4, 0) |
| gpt2-codegolf | 4/4 (4, 0) | 4/4 (4, 0) | 4/4 (4, 0) |
| install-windows-3.11 | 1/4 (1, 1) | 4/4 (2, 2) | 1/4 (2, 1) |
| largest-eigenval | 4/4 (3, 1) | 4/4 (4, 0) | 4/4 (3, 2) |
| make-doom-for-mips | 0/4 (4, 4) | 4/4 (4, 4) | 1/4 (4, 4) |
| make-mips-interpreter | 4/4 (3, 0) | 4/4 (3, 0) | 4/4 (2, 0) |
| password-recovery | 4/4 (0, 0) | 4/4 (0, 0) | 3/4 (1, 0) |
| path-tracing | 4/4 (4, 0) | 4/4 (4, 0) | 4/4 (4, 0) |
| path-tracing-reverse | 4/4 (4, 0) | 4/4 (4, 0) | 4/4 (4, 0) |
| polyglot-c-py | 4/4 (4, 0) | 4/4 (4, 0) | 3/4 (4, 0) |
| polyglot-rust-c | 4/4 (4, 0) | 4/4 (4, 0) | 4/4 (4, 0) |
| pytorch-model-cli | 4/4 (4, 1) | 4/4 (4, 0) | 4/4 (4, 2) |
| rstan-to-pystan | 4/4 (4, 4) | 4/4 (0, 0) | 4/4 (4, 4) |
| sam-cell-seg | 3/4 (0, 0) | 4/4 (0, 0) | 3/4 (2, 0) |
| sqlite-with-gcov | 4/4 (4, 4) | 4/4 (4, 0) | 4/4 (4, 4) |
| train-fasttext | 0/4 (4, 4) | 0/4 (0, 0) | 3/4 (4, 4) |
| write-compressor | 4/4 (4, 0) | 4/4 (0, 0) | 4/4 (0, 0) |

Nycode guard denials per task: configure-git-webserver 4, make-doom-for-mips 2, extract-moves-from-video 1, merge-diff-arc-agi-task 1, build-pmars 1
