== nycode
   runs: 324
   unread: 0
   bash calls: 2200
   calls with a chosen timeout: 2193
   runs with a call >= 900 s: 55
   timeout results: 11
   background starts: 41
   agent timeouts: 10
   timeouts ending on an open bash call: 10
   chosen timeout per call: none 0.00, <=60s 0.63, <=300s 0.24, <=600s 0.07, <=1800s 0.06, >1800s 0.00
   open call at an agent timeout, by its chosen timeout: <=1800s 8, <=600s 2
== cc-vanilla
   runs: 324
   unread: 0
   bash calls: 2277
   calls with a chosen timeout: 193
   runs with a call >= 900 s: 11
   timeout results: 23
   background starts: 128
   agent timeouts: 5
   timeouts ending on an open bash call: 3
   chosen timeout per call: none 0.92, <=60s 0.01, <=300s 0.02, <=600s 0.05, <=1800s 0.01, >1800s 0.00
   open call at an agent timeout, by its chosen timeout: <=600s 3
== pi-vanilla
   runs: 324
   unread: 5
   bash calls: 2078
   calls with a chosen timeout: 2008
   runs with a call >= 900 s: 58
   timeout results: 14
   background starts: 86
   agent timeouts: 13
   timeouts ending on an open bash call: 13
   chosen timeout per call: none 0.03, <=60s 0.60, <=300s 0.24, <=600s 0.05, <=1800s 0.06, >1800s 0.02
   open call at an agent timeout, by its chosen timeout: <=1800s 9, <=300s 1, <=600s 1, >1800s 1, none 1
== tasks with an agent timeout in any arm (timeouts/runs per arm)
   extract-moves-from-video             nycode 3/4  cc-vanilla 2/4  pi-vanilla 4/4
   feal-linear-cryptanalysis            nycode 2/4  cc-vanilla 2/4  pi-vanilla 2/4
   install-windows-3.11                 nycode 0/4  cc-vanilla 0/4  pi-vanilla 1/4
   make-doom-for-mips                   nycode 4/4  cc-vanilla 0/4  pi-vanilla 3/4
   schemelike-metacircular-eval         nycode 1/4  cc-vanilla 1/4  pi-vanilla 3/4
