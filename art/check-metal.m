#import <Metal/Metal.h>
int main(void){@autoreleasepool{
    id<MTLDevice> device=MTLCreateSystemDefaultDevice();
    NSLog(@"Metal available=%d, default=%@, count=%lu",device!=nil,device.name,(unsigned long)MTLCopyAllDevices().count);
    return device ? 0 : 1;
}}
