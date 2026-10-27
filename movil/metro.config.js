// La app vive dentro del repositorio de la web: evitamos que Metro tome paquetes
// (por ejemplo otra versión de React) de la carpeta node_modules de arriba.
const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
config.resolver.nodeModulesPaths = [path.resolve(__dirname, "node_modules")];
config.resolver.disableHierarchicalLookup = true;

module.exports = config;
