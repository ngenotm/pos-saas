# Install test dependencies
npm install -D vitest@^1.1.0 @vitest/ui@^1.1.0 @testing-library/react@^14.1.2 @testing-library/jest-dom@^6.1.5 @vitejs/plugin-react@^4.2.1 jsdom@^23.0.1

Write-Host ""
Write-Host "✅ Test dependencies installed successfully!" -ForegroundColor Green
Write-Host ""
Write-Host "Available test commands:" -ForegroundColor Cyan
Write-Host "  npm test              - Run all tests" -ForegroundColor White
Write-Host "  npm run test:unit     - Run unit tests only" -ForegroundColor White
Write-Host "  npm run test:coverage - Run with coverage" -ForegroundColor White
Write-Host "  npm run test:watch    - Watch mode" -ForegroundColor White
Write-Host "  npm run test:ui       - Interactive UI" -ForegroundColor White
Write-Host ""
Write-Host "To run tests now:" -ForegroundColor Yellow
Write-Host "  npm test" -ForegroundColor White
Write-Host ""
