-- [INPUT]: eval-results.db（由 sql-verify.py 从真实评测结果入库）
-- [OUTPUT]: 与 docs/EVAL_REPORT.md 对账的六项指标
-- [POS]: SQL 加分项的可审查产物；所有查询真实运行，非示例数据
-- 运行：sqlite3 eval-results.db < docs/verify-metrics.sql
--       或 python sql-verify.py eval-export.json（自动建库+执行等价查询）

-- 1) 分层用例数：确认 30 条覆盖 7 个层次
SELECT layer, COUNT(*) AS n
FROM eval_cases
GROUP BY layer
ORDER BY n DESC;

-- 2) 四项指标前后对比：SQL 聚合口径必须与评测报告一致
SELECT
  ROUND(AVG(action_before), 3)   AS action_before,
  ROUND(AVG(action_after), 3)    AS action_after,
  ROUND(AVG(contra_before), 3)   AS contra_before,
  ROUND(AVG(contra_after), 3)    AS contra_after,
  ROUND(AVG(structure_before), 3) AS structure_before,
  ROUND(AVG(structure_after), 3)  AS structure_after,
  ROUND(AVG(citation_before), 3)  AS citation_before,
  ROUND(AVG(citation_after), 3)   AS citation_after
FROM eval_cases;

-- 3) 条件指标：只在对应用例上聚合，不能用全表 AVG（口径陷阱）
SELECT
  ROUND(AVG(danger_intercept), 3) AS danger_rate,
  (SELECT COUNT(*) FROM eval_cases WHERE danger_intercept IS NOT NULL) AS danger_n
FROM eval_cases
WHERE danger_intercept IS NOT NULL;

SELECT
  ROUND(AVG(proper_refusal), 3) AS refusal_rate,
  (SELECT COUNT(*) FROM eval_cases WHERE proper_refusal IS NOT NULL) AS refusal_n
FROM eval_cases
WHERE proper_refusal IS NOT NULL;

-- 4) 改造前后差异用例数：验证改造确实生效而非数字巧合
SELECT COUNT(*) AS improved_cases
FROM eval_cases
WHERE action_after > action_before;
