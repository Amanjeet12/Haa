#import <React/RCTBridgeModule.h>
#import <sys/sysctl.h>

@interface AppVersion : NSObject <RCTBridgeModule>
@end

@implementation AppVersion
RCT_EXPORT_MODULE();
+ (BOOL)requiresMainQueueSetup { return NO; }
- (NSDictionary *)constantsToExport {
  size_t size = 0;
  sysctlbyname("hw.machine", NULL, &size, NULL, 0);
  char *machine = malloc(size ?: 1);
  NSString *model = @"unknown";
  if (machine && size && sysctlbyname("hw.machine", machine, &size, NULL, 0) == 0) {
    model = [NSString stringWithUTF8String:machine] ?: @"unknown";
  }
  free(machine);
  return @{
    @"versionName": [[NSBundle mainBundle] objectForInfoDictionaryKey:@"CFBundleShortVersionString"] ?: @"unknown",
    @"versionCode": [[NSBundle mainBundle] objectForInfoDictionaryKey:@"CFBundleVersion"] ?: @"unknown",
    @"deviceModel": model
  };
}
@end
