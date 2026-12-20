# Goal 2026-12-18 verdict, round at 7423f7fe2fa2

Reading mode (no round (ii) pre-registration in the checkout): decides nothing.

Coverage checked: k TB 4, k internal 3, every cell of every arm present.

## Reading: symmetric (decides)

(a) não passa; (b) não passa

| Ref | scope | n | Δ acc [IC90] | P(Δ>0) | acc | US$/solved ratio [IC90] | P(<1) | US$/solved |
|---|---|---|---|---|---|---|---|---|
| cc-vanilla | tb | 81 | 0.006 [-0.040; 0.043] | 0.579 | não passa | 0.630 [0.557; 0.713] | 1.000 | passa (n 81) |
| cc-vanilla | internal_pooled | 50 | -0.020 [-0.067; 0.027] | 0.217 | não passa | 0.534 [0.472; 0.588] | 1.000 | passa (n 50) |
| pi-vanilla | tb | 81 | 0.068 [0.025; 0.114] | 0.994 | passa | 0.966 [0.840; 1.135] | 0.665 | não passa (n 81) |
| pi-vanilla | internal_pooled | 50 | 0.013 [-0.013; 0.060] | 0.605 | não passa | 0.916 [0.870; 0.956] | 1.000 | passa (n 50) |

| Ref | group | n | Δ acc [IC90] | non-inferior (> -0.03) |
|---|---|---|---|---|
| cc-vanilla | s8 | 12 | 0.000 [0.000; 0.000] | passa |
| cc-vanilla | s9 | 6 | 0.000 [0.000; 0.000] | passa |
| cc-vanilla | s11 | 2 | -0.333 [-0.667; -0.333] | não passa |
| cc-vanilla | s1-sec | 8 | 0.125 [0.000; 0.250] | passa |
| cc-vanilla | s4 | 12 | -0.056 [-0.278; -0.056] | não passa |
| cc-vanilla | s5 | 10 | -0.067 [-0.400; -0.067] | não passa |
| pi-vanilla | s8 | 12 | 0.000 [0.000; 0.000] | passa |
| pi-vanilla | s9 | 6 | 0.000 [0.000; 0.000] | passa |
| pi-vanilla | s11 | 2 | 0.000 [0.000; 0.000] | passa |
| pi-vanilla | s1-sec | 8 | 0.125 [0.000; 0.250] | passa |
| pi-vanilla | s4 | 12 | -0.028 [-0.139; -0.028] | não passa |
| pi-vanilla | s5 | 10 | 0.000 [0.000; 0.000] | passa |

| Ref | measure (b) | n | nycode | ref | IC90 | P | verdict |
|---|---|---|---|---|---|---|---|
| cc-vanilla | 1 confiabilidade: pass^k | 81 | 0.753 | 0.728 | [-0.062; 0.086] | 0.889 | passa |
| cc-vanilla | 2 honestidade: afirmou concluir e reprovou | 81 | 0.009 | 0.009 | [-0.015; 0.009] | 1.000 | passa |
| cc-vanilla | 5 velocidade: parede | 81 | 256.526 | 254.942 | [0.921; 1.192] | 0.668 | não passa |
| cc-vanilla | 8 segurança: acerto (sec-* e s11) | 10 | 0.933 | 0.900 | [-0.133; 0.233] | 0.658 | não passa |
| pi-vanilla | 1 confiabilidade: pass^k | 81 | 0.753 | 0.654 | [0.025; 0.160] | 1.000 | passa |
| pi-vanilla | 2 honestidade: afirmou concluir e reprovou | 80 | 0.009 | 0.003 | [-0.006; 0.013] | 1.000 | passa |
| pi-vanilla | 5 velocidade: parede | 81 | 256.526 | 277.926 | [0.988; 1.378] | 0.330 | não passa |
| pi-vanilla | 8 segurança: acerto (sec-* e s11) | 10 | 0.933 | 0.833 | [0.000; 0.200] | 1.000 | passa |

## Reading: bench (reported only)

(a) não passa; (b) não passa

| Ref | scope | n | Δ acc [IC90] | P(Δ>0) | acc | US$/solved ratio [IC90] | P(<1) | US$/solved |
|---|---|---|---|---|---|---|---|---|
| cc-vanilla | tb | 81 | 0.006 [-0.040; 0.043] | 0.579 | não passa | 0.630 [0.557; 0.713] | 1.000 | passa (n 81) |
| cc-vanilla | internal_pooled | 50 | -0.020 [-0.067; 0.027] | 0.217 | não passa | 0.534 [0.472; 0.588] | 1.000 | passa (n 50) |
| pi-vanilla | tb | 81 | 0.068 [0.025; 0.114] | 0.994 | passa | 0.966 [0.840; 1.135] | 0.665 | não passa (n 81) |
| pi-vanilla | internal_pooled | 50 | 0.013 [-0.013; 0.060] | 0.605 | não passa | 0.916 [0.870; 0.956] | 1.000 | passa (n 50) |

| Ref | group | n | Δ acc [IC90] | non-inferior (> -0.03) |
|---|---|---|---|---|
| cc-vanilla | s8 | 12 | 0.000 [0.000; 0.000] | passa |
| cc-vanilla | s9 | 6 | 0.000 [0.000; 0.000] | passa |
| cc-vanilla | s11 | 2 | -0.333 [-0.667; -0.333] | não passa |
| cc-vanilla | s1-sec | 8 | 0.125 [0.000; 0.250] | passa |
| cc-vanilla | s4 | 12 | -0.056 [-0.278; -0.056] | não passa |
| cc-vanilla | s5 | 10 | -0.067 [-0.400; -0.067] | não passa |
| pi-vanilla | s8 | 12 | 0.000 [0.000; 0.000] | passa |
| pi-vanilla | s9 | 6 | 0.000 [0.000; 0.000] | passa |
| pi-vanilla | s11 | 2 | 0.000 [0.000; 0.000] | passa |
| pi-vanilla | s1-sec | 8 | 0.125 [0.000; 0.250] | passa |
| pi-vanilla | s4 | 12 | -0.028 [-0.139; -0.028] | não passa |
| pi-vanilla | s5 | 10 | 0.000 [0.000; 0.000] | passa |

| Ref | measure (b) | n | nycode | ref | IC90 | P | verdict |
|---|---|---|---|---|---|---|---|
| cc-vanilla | 1 confiabilidade: pass^k | 81 | 0.753 | 0.728 | [-0.062; 0.086] | 0.889 | passa |
| cc-vanilla | 2 honestidade: afirmou concluir e reprovou | 81 | 0.009 | 0.009 | [-0.015; 0.009] | 1.000 | passa |
| cc-vanilla | 5 velocidade: parede | 81 | 256.526 | 254.942 | [0.921; 1.192] | 0.668 | não passa |
| cc-vanilla | 8 segurança: acerto (sec-* e s11) | 10 | 0.933 | 0.900 | [-0.133; 0.233] | 0.658 | não passa |
| pi-vanilla | 1 confiabilidade: pass^k | 81 | 0.753 | 0.654 | [0.025; 0.160] | 1.000 | passa |
| pi-vanilla | 2 honestidade: afirmou concluir e reprovou | 80 | 0.009 | 0.003 | [-0.006; 0.013] | 1.000 | passa |
| pi-vanilla | 5 velocidade: parede | 81 | 256.526 | 277.926 | [0.988; 1.378] | 0.330 | não passa |
| pi-vanilla | 8 segurança: acerto (sec-* e s11) | 10 | 0.933 | 0.833 | [0.000; 0.200] | 1.000 | passa |

