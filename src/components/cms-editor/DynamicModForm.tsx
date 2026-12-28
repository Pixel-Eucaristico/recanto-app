'use client';

import { useEffect, useState } from 'react';
import type React from 'react';
import type { ModPropConfig } from '@/types/cms-types';
import TestimonialsEditor from './TestimonialsEditor';
import EvangelizationActionsEditor from './EvangelizationActionsEditor';
import ProjectsEditor from './ProjectsEditor';
import { ParagraphsEditor } from './ParagraphsEditor';
import { AnimationPicker } from './AnimationPicker';
import { PillarsEditor } from './PillarsEditor';
import { SectionsEditor } from './SectionsEditor';
import { ButtonsEditor } from './ButtonsEditor';
import { OurLadyHeaderEditor } from './OurLadyHeaderEditor';
import { InfographicCardsEditor } from './InfographicCardsEditor';
import { HtmlEditor } from './HtmlEditor';
import { WysiwygEditor } from './WysiwygEditor';
import { FontFamilyPicker } from './FontFamilyPicker';
import { BgColorPicker } from './BgColorPicker';
import { HeroWithAnimationEditor } from './HeroWithAnimationEditor';
import { TextImageAnimationEditor } from './TextImageAnimationEditor';
import { FormationStagesEditor } from './FormationStagesEditor';
import { TextListEditor } from './TextListEditor';
import { ActionsGridEditor } from './ActionsGridEditor';
import { ProjectsShowcaseEditor } from './ProjectsShowcaseEditor';
import { EvangelizationActionsVisualEditor } from './EvangelizationActionsVisualEditor';
import ImageUpload from './ImageUpload';

interface DynamicModFormProps {
  modId: string;
  propConfigs: ModPropConfig[];
  values: Record<string, unknown>;
  onChange: (values: Record<string, unknown>) => void;
  blockId?: string;
  onOpenLibrary?: (callback: (modId: string) => void) => void;
}

export default function DynamicModForm({
  modId,
  propConfigs,
  values,
  onChange,
  blockId,
  onOpenLibrary,
}: DynamicModFormProps) {
  const [formValues, setFormValues] = useState<Record<string, unknown>>(values);

  useEffect(() => {
    setFormValues(values);
  }, [values]);

  const handleChange = (propName: string, value: unknown) => {
    const newValues = { ...formValues, [propName]: value };
    setFormValues(newValues);
    onChange(newValues);
  };

  const renderInput = (config: ModPropConfig) => {
    // Suporta tanto 'name' quanto 'key' (legacy) para compatibilidade
    const propName = config.name || config.key || '';
    const value = formValues[propName] ?? config.default ?? config.defaultValue ?? '';
    const strValue =
      typeof value === 'string'
        ? value
        : value !== undefined && value !== null
          ? String(value)
          : '';
    const numValue = typeof value === 'number' ? value : Number(value ?? 0);
    const boolValue = Boolean(value);
    const fileName = (config as ModPropConfig & { fileName?: string }).fileName;

    switch (config.type) {
      case 'select':
        // Select dropdown com suporte para string[] ou {value, label}[]
        return (
          <select
            className="select select-bordered w-full"
            value={strValue}
            onChange={(e) => handleChange(propName, e.target.value)}
          >
            {config.options?.map((option) => {
              // Suporta tanto strings quanto objetos {value, label}
              const optionValue = typeof option === 'string' ? option : option.value;
              const optionLabel = typeof option === 'string' ? option : option.label;
              return (
                <option key={optionValue} value={optionValue}>
                  {optionLabel}
                </option>
              );
            })}
          </select>
        );

      case 'string':
        if (config.options && config.options.length > 0) {
          // Select dropdown for predefined options (legacy support)
          return (
            <select
              className="select select-bordered w-full"
              value={strValue}
              onChange={(e) => handleChange(propName, e.target.value)}
            >
              {config.options.map((option) => {
                const optionValue = typeof option === 'string' ? option : option.value;
                const optionLabel = typeof option === 'string' ? option : option.label;
                return (
                  <option key={optionValue} value={optionValue}>
                    {optionLabel}
                  </option>
                );
              })}
            </select>
          );
        } else if (config.multiline) {
          // Textarea for multiline strings
          return (
            <textarea
              className="textarea textarea-bordered w-full h-24"
              placeholder={config.placeholder || ''}
              value={strValue}
              onChange={(e) => handleChange(propName, e.target.value)}
            />
          );
        } else {
          // Regular text input
          return (
            <input
              type="text"
              className="input input-bordered w-full"
              placeholder={config.placeholder || ''}
              value={strValue}
              onChange={(e) => handleChange(propName, e.target.value)}
            />
          );
        }

      case 'number':
        return (
          <input
            type="number"
            className="input input-bordered w-full"
            placeholder={config.placeholder || ''}
            value={numValue}
            onChange={(e) => handleChange(propName, parseFloat(e.target.value) || 0)}
          />
        );

      case 'boolean':
        return (
          <input
            type="checkbox"
            className="checkbox checkbox-primary"
            checked={boolValue}
            onChange={(e) => handleChange(propName, e.target.checked)}
          />
        );

      case 'image':
        return (
          <ImageUpload
            value={strValue}
            onChange={(newValue) => handleChange(propName, newValue)}
            label={config.label}
            customFileName={fileName}
          />
        );

      case 'image-dated':
        return (
          <ImageUpload
            value={strValue}
            onChange={(newValue) => handleChange(propName, newValue)}
            label={config.label}
            mode="dated"
            customFileName={fileName}
          />
        );

      case 'url':
        return (
          <input
            type="url"
            className="input input-bordered w-full"
            placeholder={config.placeholder || 'https://...'}
            value={strValue}
            onChange={(e) => handleChange(propName, e.target.value)}
          />
        );

      case 'testimonials-editor':
        return (
          <TestimonialsEditor
            value={strValue}
            onChange={(newValue) => handleChange(propName, newValue)}
          />
        );

      case 'projects-editor':
        return (
          <ProjectsEditor
            value={strValue}
            onChange={(newValue) => handleChange(propName, newValue)}
          />
        );

      case 'paragraphs-editor':
        return (
          <ParagraphsEditor
            value={Array.isArray(value) ? value.map(String) : []}
            onChange={(newValue) => handleChange(propName, newValue)}
          />
        );

      case 'animation-picker':
        return (
          <AnimationPicker
            value={strValue}
            onChange={(newValue) => handleChange(propName, newValue)}
          />
        );

      case 'pillars-editor':
        return (
          <PillarsEditor
            value={
              (Array.isArray(value) ? value : []) as React.ComponentProps<
                typeof PillarsEditor
              >['value']
            }
            onChange={(newValue) => handleChange(propName, newValue)}
            blockId={blockId} // Pass blockId for DND
            onOpenLibrary={onOpenLibrary}
          />
        );

      case 'sections-editor':
        return (
          <SectionsEditor
            value={
              (Array.isArray(value) ? value : []) as React.ComponentProps<
                typeof SectionsEditor
              >['value']
            }
            onChange={(newValue) => handleChange(propName, newValue)}
            onOpenLibrary={onOpenLibrary}
          />
        );

      case 'buttons-editor':
        return (
          <ButtonsEditor
            value={
              (Array.isArray(value) ? value : []) as React.ComponentProps<
                typeof ButtonsEditor
              >['value']
            }
            onChange={(newValue) => handleChange(propName, newValue)}
          />
        );

      case 'our-lady-header-editor':
        return (
          <OurLadyHeaderEditor
            value={value as React.ComponentProps<typeof OurLadyHeaderEditor>['value']}
            onChange={(newValue) => handleChange(propName, newValue)}
          />
        );

      case 'infographic-cards-editor':
        return (
          <InfographicCardsEditor
            value={
              (Array.isArray(value) ? value : []) as React.ComponentProps<
                typeof InfographicCardsEditor
              >['value']
            }
            onChange={(newValue) => handleChange(propName, newValue)}
          />
        );

      case 'html-editor':
        return (
          <HtmlEditor
            value={strValue}
            onChange={(newValue) => handleChange(propName, newValue)}
            placeholder={config.placeholder}
          />
        );

      case 'wysiwyg-editor':
        return (
          <WysiwygEditor
            value={strValue}
            onChange={(newValue) => handleChange(propName, newValue)}
            placeholder={config.placeholder}
          />
        );

      case 'font-family':
        return (
          <FontFamilyPicker
            value={strValue || undefined}
            onChange={(newValue) => handleChange(propName, newValue)}
          />
        );

      case 'bg-color':
        return (
          <BgColorPicker
            value={strValue || undefined}
            onChange={(newValue) => handleChange(propName, newValue)}
          />
        );

      case 'hero-with-animation-editor':
        return (
          <HeroWithAnimationEditor
            value={value as React.ComponentProps<typeof HeroWithAnimationEditor>['value']}
            onChange={(newValue) => handleChange(propName, newValue)}
          />
        );

      case 'text-image-animation-editor':
        return (
          <TextImageAnimationEditor
            value={value as React.ComponentProps<typeof TextImageAnimationEditor>['value']}
            onChange={(newValue) => handleChange(propName, newValue)}
          />
        );

      case 'formation-stages-editor':
        return (
          <FormationStagesEditor
            value={
              (Array.isArray(value) ? value : []) as React.ComponentProps<
                typeof FormationStagesEditor
              >['value']
            }
            onChange={(newValue) => handleChange(propName, newValue)}
          />
        );

      case 'text-list-editor':
        return (
          <TextListEditor
            value={Array.isArray(value) ? value.map(String) : []}
            onChange={(newValue) => handleChange(propName, newValue)}
          />
        );

      case 'actions-grid-editor':
        return (
          <ActionsGridEditor
            value={formValues}
            onChange={(newValue) => {
              setFormValues(newValue);
              onChange(newValue);
            }}
          />
        );

      case 'projects-showcase-editor':
        return (
          <ProjectsShowcaseEditor
            value={formValues}
            onChange={(newValue) => {
              setFormValues(newValue);
              onChange(newValue);
            }}
          />
        );

      case 'evangelization-actions-editor':
        return (
          <EvangelizationActionsVisualEditor
            value={formValues}
            onChange={(newValue) => {
              setFormValues(newValue);
              onChange(newValue);
            }}
          />
        );

      default:
        return (
          <input
            type="text"
            className="input input-bordered w-full"
            placeholder={config.placeholder || ''}
            value={strValue}
            onChange={(e) => handleChange(propName, e.target.value)}
          />
        );
    }
  };

  return (
    <div className="space-y-4">
      {propConfigs.map((config) => {
        const propName = config.name || config.key || '';
        const helpText = config.description || config.helpText || '';

        return (
          <div key={propName} className="form-control">
            <label className="label">
              <span className="label-text font-semibold">
                {config.label}
                {config.required && <span className="text-error ml-1">*</span>}
              </span>
            </label>
            {renderInput(config)}
            {helpText && (
              <label className="label">
                <span className="label-text-alt text-base-content/60">{helpText}</span>
              </label>
            )}
          </div>
        );
      })}
    </div>
  );
}
