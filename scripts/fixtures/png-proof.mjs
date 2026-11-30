import assert from 'node:assert/strict';
import {inflateSync} from 'node:zlib';

const PNG_SIGNATURE=Buffer.from([137,80,78,71,13,10,26,10]);
const crcTable=Array.from({length:256},(_,value)=>{for(let bit=0;bit<8;bit++)value=value&1?0xedb88320^(value>>>1):value>>>1;return value>>>0;});
function crc32(bytes){let crc=0xffffffff;for(const value of bytes)crc=crcTable[(crc^value)&255]^(crc>>>8);return (crc^0xffffffff)>>>0;}

// Validate downloaded bytes independently of the browser and export function.
// Canvas PNG output has ordinary non-interlaced 8-bit RGB/RGBA scanlines.
export function inspectCanvasPng(bytes){
  assert(Buffer.isBuffer(bytes));assert(bytes.length>100,'PNG has actual encoded content');
  assert(bytes.subarray(0,8).equals(PNG_SIGNATURE),'downloaded file is PNG');
  const chunks=[],data=[];let offset=8,width,height,depth,color,interlace;
  while(offset<bytes.length){
    assert(offset+12<=bytes.length,'complete PNG chunk header');
    const size=bytes.readUInt32BE(offset),type=bytes.toString('ascii',offset+4,offset+8),end=offset+12+size;
    assert(end<=bytes.length,'complete '+type+' PNG chunk');
    assert.equal(crc32(bytes.subarray(offset+4,offset+8+size)),bytes.readUInt32BE(offset+8+size),type+' PNG chunk CRC');
    chunks.push(type);
    if(type==='IHDR'){assert.equal(size,13);width=bytes.readUInt32BE(offset+8);height=bytes.readUInt32BE(offset+12);depth=bytes[offset+16];color=bytes[offset+17];interlace=bytes[offset+20];}
    if(type==='IDAT')data.push(bytes.subarray(offset+8,offset+8+size));
    offset=end;if(type==='IEND')break;
  }
  assert.equal(chunks[0],'IHDR');assert.equal(chunks.at(-1),'IEND');assert.equal(offset,bytes.length,'no trailing or truncated PNG bytes');
  assert(width>=390&&height>200,'report has useful pixel dimensions');assert.equal(depth,8);assert([2,6].includes(color),'canvas RGB or RGBA PNG');assert.equal(interlace,0);
  const channels=color===6?4:3,expected=(width*channels+1)*height;
  const inflated=inflateSync(Buffer.concat(data),{maxOutputLength:Math.max(expected,1024)});
  assert.equal(inflated.length,expected,'all PNG scanlines decode');
  return {width,height,bytes:bytes.length,colorType:color,chunkCount:chunks.length,crcValidated:true,scanlinesDecoded:true};
}
