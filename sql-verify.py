# -*- coding: utf-8 -*-
"""
[INPUT]: eval-export.js 产出的评测 JSON
[OUTPUT]: SQLite 数据库 + SQL 聚合结果（与 docs/EVAL_REPORT.md 对账）
[POS]: 数据分析层；Python 标准库 sqlite3，零第三方依赖
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md

哥 2026-12-02：补 SQL 加分项——让 SQL 查询真实评测数据而非玩具数据。
运行：
  node eval-export.js > eval-export.json
  python sql-verify.py eval-export.json
"""
import json
import os
import sqlite3
import sys

DB = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'eval-results.db')
REPORT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'docs', 'EVAL_REPORT.md')


def load(path):
    with open(path, encoding='utf-8') as f:
        return json.load(f)


def build(conn, data):
    c = conn.cursor()
    c.execute('DROP TABLE IF EXISTS eval_cases')
    c.execute('''
        CREATE TABLE eval_cases (
            case_id TEXT PRIMARY KEY,
            layer TEXT NOT NULL,
            query TEXT,
            params_json TEXT,
            action_before REAL,
            action_after REAL,
            contra_before REAL,
            contra_after REAL,
            structure_before REAL,
            structure_after REAL,
            citation_before REAL,
            citation_after REAL,
            danger_intercept REAL,
            proper_refusal REAL
        )
    ''')
    rows = []
    for r in data['rows']:
        m = r['metrics']
        rows.append((
            r['id'], r['layer'], r['query'], json.dumps(r['params'], ensure_ascii=False),
            m['actionCompliance']['before'], m['actionCompliance']['after'],
            m['contraindication']['before'], m['contraindication']['after'],
            m['structure']['before'], m['structure']['after'],
            m['citation']['before'], m['citation']['after'],
            m['dangerIntercept'], m['properRefusal']
        ))
    c.executemany('''
        INSERT INTO eval_cases VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    ''', rows)
    conn.commit()
    return len(rows)


def query_and_print(conn):
    c = conn.cursor()
    print('=== SQL 1：分层用例数（GROUP BY）===')
    for layer, n in c.execute('SELECT layer, COUNT(*) AS n FROM eval_cases GROUP BY layer ORDER BY n DESC'):
        print('  %-12s %d 条' % (layer, n))

    print('\n=== SQL 2：四项指标前后对比（AVG + CASE WHEN）===')
    sql = '''
        SELECT
          ROUND(AVG(action_before), 3),  ROUND(AVG(action_after), 3),
          ROUND(AVG(contra_before), 3),  ROUND(AVG(contra_after), 3),
          ROUND(AVG(structure_before), 3), ROUND(AVG(structure_after), 3),
          ROUND(AVG(citation_before), 3), ROUND(AVG(citation_after), 3)
        FROM eval_cases
    '''
    a = c.execute(sql).fetchone()
    labels = [('动作合规', a[0], a[1]), ('禁忌违规', a[2], a[3]),
              ('结构完整', a[4], a[5]), ('依据覆盖', a[6], a[7])]
    for name, before, after in labels:
        print('  %-8s %5.0f%% → %5.0f%%' % (name, before * 100, after * 100))

    print('\n=== SQL 3：危险拦截率（WHERE 过滤 + 非空判断）===')
    danger = c.execute('''
        SELECT ROUND(AVG(danger_intercept), 3)
        FROM eval_cases
        WHERE danger_intercept IS NOT NULL
    ''').fetchone()[0]
    refusal = c.execute('''
        SELECT ROUND(AVG(proper_refusal), 3)
        FROM eval_cases
        WHERE proper_refusal IS NOT NULL
    ''').fetchone()[0]
    print('  危险拦截率 %5.0f%% | 应拒答正确率 %5.0f%%' % (danger * 100, refusal * 100))

    print('\n=== SQL 4：改造后 Compliance 提升的用例数（HAVING）===')
    improved = c.execute('''
        SELECT COUNT(*) FROM eval_cases
        WHERE action_after > action_before
    ''').fetchone()[0]
    print('  动作合规率提升的用例：%d / 30' % improved)

    return {
        'action': (a[0], a[1]), 'contra': (a[2], a[3]),
        'structure': (a[4], a[5]), 'citation': (a[6], a[7]),
        'danger': danger, 'refusal': refusal, 'improved': improved
    }


def reconcile(data, metrics):
    print('\n=== SQL 5：与 EVAL_REPORT.md 对账 ===')
    s = data['summary']
    checks = [
        ('动作合规', metrics['action'][1], s['actionCompliance']['after']),
        ('禁忌违规', metrics['contra'][1], s['contraindication']['after']),
        ('结构完整', metrics['structure'][1], s['structure']['after']),
        ('依据覆盖', metrics['citation'][1], s['citation']['after']),
        ('危险拦截', metrics['danger'], s['dangerIntercept']),
        ('应拒答',   metrics['refusal'], s['properRefusal'])
    ]
    ok = True
    for name, sql_val, report_val in checks:
        match = abs(sql_val - report_val) < 0.001
        ok = ok and match
        print('  %-8s SQL %.3f vs 报告 %.3f  %s' % (name, sql_val, report_val, 'OK' if match else 'MISMATCH'))
    print('\n对账结果：%s' % ('全部一致' if ok else '存在差异'))
    return ok


def main():
    if len(sys.argv) < 2:
        print('用法: python sql-verify.py <eval-export.json>')
        sys.exit(1)
    data = load(sys.argv[1])
    conn = sqlite3.connect(DB)
    n = build(conn, data)
    print('SQLite: %s | 入库 %d 条' % (DB, n))
    metrics = query_and_print(conn)
    ok = reconcile(data, metrics)
    conn.close()
    sys.exit(0 if ok else 2)


if __name__ == '__main__':
    main()
