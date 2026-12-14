import { ok } from '../lib/http.js';
import { requireAuth } from '../lib/auth.js';
import { dashboard, salesReport, topProductsReport } from '../services/reportService.js';

export function registerReportRoutes(router) {
  router.get('/reports/dashboard', requireAuth(), async (req, res) => ok(res, await dashboard()));
  router.get('/reports/sales', requireAuth(), async (req, res) => ok(res, await salesReport(req.query)));
  router.get('/reports/top-products', requireAuth(), async (req, res) => ok(res, await topProductsReport(req.query)));
}
