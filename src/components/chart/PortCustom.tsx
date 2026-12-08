import React, { CSSProperties, ReactNode, useContext } from 'react';
import Tooltip from '@mui/material/Tooltip';
import { IPortDefaultProps } from '@mrblenny/react-flow-chart';
import { NodeIODirection } from './NodeIODialog';
import { UserInfoContext } from '../cells/UserInfoContext';

type EditNodeIO = (
  nodeId: string,
  direction: NodeIODirection,
  name: string
) => void;

function PortDefaultOuter({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        width: '20px',
        height: '20px',
        cursor: 'pointer',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center'
      }}
    >
      {children}
    </div>
  );
}

function PortDot({ color }: { color: CSSProperties['color'] }) {
  return (
    <div
      style={{
        width: '20px',
        height: '20px',
        background: color,
        borderRadius: '50%',
        cursor: 'pointer'
      }}
    />
  );
}

function PortLabel({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        display: 'inline-block',
        maxWidth: '100px',
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        marginLeft: '5px',
        marginRight: '5px',
        fontSize: '13px'
      }}
    >
      {children}
    </div>
  );
}

function PortCustomElement(
  props: IPortDefaultProps & { onEditIO?: EditNodeIO }
) {
  const isSpecialNode =
    props.port.properties.parentNodeType !== 'workflow-cell';
  const isDraft = props.port.properties.parentNodeIsDraft === true;
  const userinfo = useContext(UserInfoContext);
  const isOwner =
    props.port.properties.parentNodeOwner === userinfo.preferred_username;
  const direction: NodeIODirection =
    props.port.type === 'left' ? 'input' : 'output';

  const positionStyle = props.port.type === 'left' ? { left: 0 } : { right: 0 };

  return (
    <PortDefaultOuter>
      <Tooltip
        title={
          isDraft && isOwner
            ? `Edit ${direction} "${props.port.id}"`
            : props.port.id
        }
        placement="bottom"
        arrow
      >
        <div
          style={{
            position: 'absolute',
            display: 'flex',
            ...positionStyle
          }}
          onClick={event => {
            if (!isDraft || !isOwner || props.onEditIO === undefined) {
              return;
            }
            const nodeId =
              event.currentTarget.closest<HTMLElement>('[data-node-id]')
                ?.dataset.nodeId;
            if (nodeId === undefined) {
              console.error(
                `Cannot edit port without a node ID: ${props.port.id}`
              );
              return;
            }
            props.onEditIO(nodeId, direction, props.port.id);
          }}
        >
          {isSpecialNode ? (
            <PortDot color="#3C8F49" />
          ) : (
            <>
              {props.port.type === 'right' && (
                <PortLabel>{props.port.id}</PortLabel>
              )}
              <PortDot color={props.port.properties.color} />
              {props.port.type === 'left' && (
                <PortLabel>{props.port.id}</PortLabel>
              )}
            </>
          )}
        </div>
      </Tooltip>
    </PortDefaultOuter>
  );
}

export const PortCustom = (props: IPortDefaultProps) =>
  PortCustomElement(props);

export function portCustomFactory(onEditIO: EditNodeIO) {
  return (props: IPortDefaultProps) =>
    PortCustomElement({ ...props, onEditIO });
}
