import { replaceLatexWithEquations } from '@/helpers/regexHelpers';
import { DndProvider, useDrag, useDrop } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import clsx from 'clsx';
import type {
  TableOption,
  TableOption as TableOptionType,
} from '@/types/table';
import { Button } from 'cim-atoms';

enum ItemTypes {
  BOX = 'box',
}

interface Props {
  id?: string;
  leftOptions: TableOptionType[];
  rightOptions: TableOptionType[];
  value: any;
  onChange?: (id: string, item: object) => void;
  reset?: (id: string) => void;
  hideExtra?: boolean;
  hideReset?: boolean;
}
export default function TableOption({
  id = '',
  leftOptions,
  rightOptions,
  value = {},
  onChange,
  reset,
  hideExtra,
  hideReset,
}: Props) {
  const filteredRightOptions = rightOptions.filter((opt) => {
    return !Object.values(value || {}).includes(opt.id);
  });

  const handleChange = (index: number, option: TableOptionType) => {
    const leftOption = leftOptions[index];
    if (onChange) {
      onChange(id, { [leftOption.id]: option.id });
    }
  };

  return (
    <div>
      <DndProvider backend={HTML5Backend}>
        {!hideReset && reset && <Button onClick={() => reset(id)}>Reset</Button>}
        <table>
          <tbody>
            {leftOptions.map((option, index) => (
              <tr key={index}>
                <td
                  className="p-4 min-w-64 border"
                  dangerouslySetInnerHTML={{
                    __html: replaceLatexWithEquations(option.option),
                  }}
                />
                <OptionDropBox
                  index={index}
                  value={
                    (value as any)?.[option.id] &&
                    rightOptions.find((item) => item.id === (value as any)[option.id])
                  }
                  handleChange={handleChange}
                />
              </tr>
            ))}
          </tbody>
        </table>

        {!hideExtra && <Options options={filteredRightOptions} />}
      </DndProvider>
    </div>
  );
}

interface OptionDropBoxProps {
  index: number;
  value: { id: string; option: string };
  handleChange: (index: number, option: TableOptionType) => void;
}
const OptionDropBox = ({ index, value, handleChange }: OptionDropBoxProps) => {
  const [{ isOver }, drop] = useDrop(() => ({
    accept: ItemTypes.BOX,
    drop: (item: TableOptionType, monitor) => {
      const didDrop = monitor.didDrop();
      if (didDrop) return; // prevent nested drops

      handleChange(index, item);
      return { index };
    },
    collect: (monitor) => ({
      isOver: monitor.isOver(),
    }),
  }));

  return (
    <td
      ref={drop as any}
      className={clsx('p-2 min-w-64 border', isOver && 'bg-muted')}
      dangerouslySetInnerHTML={
        value?.option ? { __html: value.option } : undefined
      }
    />
  );
};

const Options = ({ options }: { options: TableOptionType[] }) => {
  return (
    <div>
      {options.map((opt) => (
        <TableOptionType key={opt.option} option={opt} />
      ))}
    </div>
  );
};

const TableOptionType = ({ option }: { option: TableOptionType }) => {
  const [{ isDragging }, drag] = useDrag(
    () => ({
      type: ItemTypes.BOX,
      item: { option },
      collect: (monitor) => ({
        isDragging: monitor.isDragging(),
      }),
    }),
    [option],
  );

  return (
    <div
      ref={(node) => {
        drag(node);
      }}
      className={clsx(
        'p-4 border w-max min-w-64 m-2',
        isDragging ? 'opacity-50' : 'opacity-100',
      )}
      dangerouslySetInnerHTML={{
        __html: replaceLatexWithEquations(option.option),
      }}
    />
  );
};
