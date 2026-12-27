/** Public entry of the pattern options feature: the controlled panel, its value and the hook the page uses. */
export { PatternOptionsPanel, type PatternOptionsPanelProps } from "./PatternOptionsPanel";
export { useSelectedOptionSources, type SelectedOptionSources } from "./hooks/use-selected-option-sources";
export { defaultPatternOptions, fromVersion, type PatternOptionsValue } from "./model/pattern-options";
export { EasePreference } from "./components/EasePreference";
export { SeamAllowanceFields } from "./components/SeamAllowanceFields";
export { isDefaultSeamAllowance, withClientSet, withSeamAllowance } from "./model/pattern-options";
