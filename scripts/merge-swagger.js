/**
 * Merge Swagger/OpenAPI Documentation Files
 * 
 * This script combines the modular OpenAPI specification files
 * (openapi.json, paths.json, schemas.json) into a single complete spec.
 */

const fs = require('fs');
const path = require('path');

const SWAGGER_DIR = path.join(__dirname, '..', 'docs', 'swagger');
const OUTPUT_FILE = path.join(SWAGGER_DIR, 'openapi-complete.json');

function readJSON(filename) {
  const filePath = path.join(SWAGGER_DIR, filename);
  const content = fs.readFileSync(filePath, 'utf8');
  return JSON.parse(content);
}

function mergeSwaggerDocs() {
  console.log('🔄 Merging Swagger documentation files...\n');

  try {
    // Read all parts
    const openapi = readJSON('openapi.json');
    const paths = readJSON('paths.json');
    const schemas = readJSON('schemas.json');

    console.log('✅ Read openapi.json');
    console.log('✅ Read paths.json');
    console.log('✅ Read schemas.json\n');

    // Merge into complete spec
    const completeSpec = {
      ...openapi,
      paths: paths,
      components: {
        ...openapi.components,
        schemas: schemas
      }
    };

    // Write merged spec
    fs.writeFileSync(
      OUTPUT_FILE,
      JSON.stringify(completeSpec, null, 2),
      'utf8'
    );

    console.log('✅ Created complete OpenAPI specification\n');
    console.log(`📄 Output: ${OUTPUT_FILE}\n`);

    // Print statistics
    const pathCount = Object.keys(paths).length;
    const schemaCount = Object.keys(schemas).length;
    const tagCount = openapi.tags.length;

    console.log('📊 Documentation Statistics:');
    console.log(`   • API Endpoints: ${pathCount}`);
    console.log(`   • Data Schemas: ${schemaCount}`);
    console.log(`   • API Categories: ${tagCount}`);
    console.log(`   • OpenAPI Version: ${openapi.openapi}\n`);

    console.log('🎉 Swagger documentation merge complete!\n');
    console.log('💡 Next steps:');
    console.log('   • View in Swagger Editor: https://editor.swagger.io/');
    console.log('   • Validate: npx swagger-cli validate ' + OUTPUT_FILE);
    console.log('   • Generate client: npx openapi-generator-cli generate -i ' + OUTPUT_FILE);

    return true;
  } catch (error) {
    console.error('❌ Error merging Swagger docs:', error.message);
    return false;
  }
}

// Run the merge
if (require.main === module) {
  const success = mergeSwaggerDocs();
  process.exit(success ? 0 : 1);
}

module.exports = { mergeSwaggerDocs };
