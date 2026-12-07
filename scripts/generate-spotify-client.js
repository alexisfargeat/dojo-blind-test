import { mkdir, readFile, writeFile } from 'fs/promises';

const openapi = JSON.parse(
  await readFile(new URL('../openapi.json', import.meta.url), 'utf-8'),
);

const targetDirectory = 'src/lib/spotify/model';

async function generateSpotifyClient() {
  console.log('\nLaunched generate-spotify-client script');
  console.log('Generating Spotify client from OpenApi spec file...\n');
  await mkdir(targetDirectory, { recursive: true }); // Generate target directory

  const schemas = openapi.components.schemas;
  const typesToGenerate = Object.keys(schemas);

  for (const typeName of typesToGenerate) {
    const typeSchema = schemas[typeName];
    generateType(typeName, typeSchema);
  }
}

function generateType(typeName, typeSchema) {
  console.log(`Generating type ${typeName}...`);

  const generatedCode = getGeneratedCode(typeName, typeSchema);

  writeFile(`${targetDirectory}/${typeName}.ts`, generatedCode);
}

function getGeneratedCode(typeName, typeSchema) {
  var imports = new Set();
  const generatedType = getGeneratedType(typeSchema, imports);

  return (
    Array.from(imports)
      .sort()
      .map(i => `import { ${i} } from "./${i}";`)
      .join('\n') + `\n\nexport type ${typeName} = ${generatedType};`
  );
}

function getGeneratedType(typeSchema, imports) {
  if ('$ref' in typeSchema) {
    const usedType = typeSchema['$ref'].split('/').pop();

    console.log(imports);

    imports.add(usedType);
    return usedType;
  }

  const schemaType = typeSchema.type;

  switch (schemaType) {
    case 'number':
    case 'integer':
      return 'number';
    case 'string':
      if (typeSchema.enum) {
        return typeSchema.enum.map(x => `'${x}'`).join(' | ');
      }

      return 'string';
    case 'boolean':
      return 'boolean';
    case 'array':
      const itemType = getGeneratedType(typeSchema.items, imports);

      if (itemType.indexOf(' | ') !== -1) {
        return `(${itemType})[]`;
      }

      return `${itemType}[]`;
    case 'object': {
      const requiredProperties = typeSchema.required || [];
      var res = '{\n';

      for (const [propertyName, propertySchema] of Object.entries(
        typeSchema.properties || {},
      )) {
        const propertyType = getGeneratedType(propertySchema, imports);
        res += `  ${propertyName}${
          requiredProperties.includes(propertyName) ? '' : '?'
        }: ${propertyType};\n`;
      }
      res += '}';
      return res;
    }
    default:
      if (typeSchema.allOf) {
        return typeSchema.allOf
          .map(x => getGeneratedType(x, imports))
          .join(' & ');
      }

      if (typeSchema.oneOf) {
        return typeSchema.oneOf
          .map(x => getGeneratedType(x, imports))
          .join(' | ');
      }

      throw new Error(`Unsupported schema type: ${JSON.stringify(typeSchema)}`);
  }
}

generateSpotifyClient();
