/**
 * Unified type exports for smart-form package
 * 
 * This barrel file exports all types from the package for easy importing:
 * - SmartForm core types (validation, fields, forms)
 * - SmartForm context types (for dynamic field registration)
 */

// SmartForm core types
export * from './smartForm.types';

// SmartForm mode + style-preset types (three-mode dispatch system)
export * from './smartFormPreset.types';

// SmartForm context types (for dynamic field registration in nested components)
export type { SmartFormContextValue } from '../smartForm/SmartFormContext';


