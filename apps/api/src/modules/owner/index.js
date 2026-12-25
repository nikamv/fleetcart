import { Router } from 'express';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { ROLES } from '@fleetcart/shared';
import { branchesRouter, branchStaffRouter } from './branches.routes.js';
import businessRouter from './business.routes.js';
import overviewRouter from './overview.routes.js';
import settlementsRouter from './settlements.routes.js';
import { adsRouter } from './ads.routes.js';
import { ingredientsRouter, allergensRouter } from '../ingredients/ingredients.routes.js';
import { recipesRouter } from '../recipes/recipes.routes.js';
import { mealsRouter, mealCategoriesRouter, availabilityRouter } from '../meals/meals.routes.js';
import { subscriptionPlansRouter, deliverySlotsRouter, dietTemplatesRouter } from '../subscriptions/subscriptions.routes.js';

/** All /owner/* routes except /owner/auth require an authenticated OWNER. Scope comes from the token. */
const router = Router();
router.use(authenticate, requireRole(ROLES.OWNER));

router.use('/business', businessRouter);
router.use('/branches', availabilityRouter);
router.use('/branches', branchesRouter);
router.use('/branch-staff', branchStaffRouter);
router.use('/allergens', allergensRouter);
router.use('/ingredients', ingredientsRouter);
router.use('/recipes', recipesRouter);
router.use('/meal-categories', mealCategoriesRouter);
router.use('/meals', mealsRouter);
router.use('/diet-templates', dietTemplatesRouter);
router.use('/subscription-plans', subscriptionPlansRouter);
router.use('/delivery-slots', deliverySlotsRouter);
router.use('/ads', adsRouter);
router.use('/', settlementsRouter);
router.use('/', overviewRouter);

export default router;