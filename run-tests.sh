#!/usr/bin/env bash
set -e

echo "=========================================================="
echo " Running Multi-Tenant CSV Export API Isolation Test Suite"
echo "=========================================================="

# Execute isolation tests via Jest
npm run test:isolation

echo "=========================================================="
echo " All functional isolation tests passed successfully!     "
echo "=========================================================="
