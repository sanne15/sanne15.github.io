---
title: Knuth 최적화
aliases: [Knuth's optimization, 크누스 최적화]
field: 알고리즘
summary: 비용이 사각 부등식과 단조성을 만족하는 구간 DP를 O(n³)에서 O(n²)으로 줄이는 기법.
draft_note: 초안
---

다음 꼴의 점화식에 쓴다.

$$ DP[i][j]=\min_{i \le k<j}(DP[i][k]+DP[k][j])+C[i][j] $$

## 조건

$a \le b \le c \le d$ 일 때 비용 $C$ 가 두 조건을 만족해야 한다.

- 사각 부등식(quadrangle inequality): $C[a][c] + C[b][d] \le C[a][d] + C[b][c]$
- 단조성(monotonicity): $C[b][c] \le C[a][d]$

## 결과

$DP[i][j]$ 가 최소가 되는 가장 작은 $k$ 를 $A[i][j]$ 라 하면 $A[i][j-1] \le A[i][j] \le A[i+1][j]$ 가 성립한다. $k$ 를 이 범위에서만 찾으면 전체 시간이 $O(n^3)$ 에서 $O(n^2)$ 으로 줄어든다.
